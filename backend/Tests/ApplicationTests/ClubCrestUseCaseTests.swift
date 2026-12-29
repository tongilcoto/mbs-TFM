import Domain
import Foundation
import Testing
@testable import Application

/// Nivel 2 (§8.1): subir, quitar y entregar el escudo del club (`D-177`, R14.7), con el almacén y el saneado
/// falseados de la foto. Lo que deciden los casos de uso: **qué clave** lleva (de escudo, nueva en cada subida),
/// **que el club la apunta**, y **qué fichero se borra**: el de antes, que solo era del club.
@Suite("Club · R14.7 · el escudo: subirlo, cambiarlo, quitarlo y entregarlo")
struct ClubCrestUseCaseTests {

    typealias MemoryStore = PlayerPhotoUseCaseTests.MemoryStore
    typealias FakeSanitizer = PlayerPhotoUseCaseTests.FakeSanitizer
    static let actor = ActorContext(clubSlug: try! Slug("celtic-castilla"))
    static let epoch = Date(timeIntervalSince1970: 0)

    static func seeded(crestKey: String? = nil) async throws -> IngestionStore {
        let store = IngestionStore()
        await store.seed(club: try Club(
            id: ClubID(raw: UUID()), name: "Celtic Castilla", shortName: "Celtic",
            slug: try Slug("celtic-castilla"), crestKey: crestKey, federation: .rffm,
            createdAt: epoch, updatedAt: epoch))
        return store
    }

    static func upload(_ data: IngestionStore, _ files: MemoryStore, id: UUID, rejection: PhotoRejection? = nil)
        -> UploadClubCrest
    {
        UploadClubCrest(
            unitOfWork: FakeUnitOfWork(store: data), store: files, sanitizer: FakeSanitizer(rejection: rejection),
            ids: SequentialUUIDProvider([id]))
    }

    @Test("subir guarda el escudo saneado con una clave de escudo nueva, y el club la apunta")
    func uploadStoresAndRecords() async throws {
        let (data, files, id) = (try await Self.seeded(), MemoryStore(), UUID())
        let club = try await Self.upload(data, files, id: id).execute(bytes: [1, 2], declared: .png, actor: Self.actor)

        let key = PhotoKey.crest(club: Self.actor.clubSlug, id: id)
        #expect(club.crestKey == key.value)
        #expect(await data.club?.crestKey == key.value)
        #expect(await files.files[key.value] == [0xBB, 1, 2], "lo guardado es lo del saneado del escudo")
    }

    @Test("cambiar el escudo borra el fichero de antes")
    func replacingDeletesTheOldFile() async throws {
        let old = PhotoKey.crest(club: Self.actor.clubSlug, id: UUID())
        let (data, files, id) = (try await Self.seeded(crestKey: old.value), MemoryStore(), UUID())
        try await files.save([9], at: old)

        _ = try await Self.upload(data, files, id: id).execute(bytes: [1], declared: .jpeg, actor: Self.actor)

        #expect(await files.files[old.value] == nil)
        #expect(await files.files[PhotoKey.crest(club: Self.actor.clubSlug, id: id).value] != nil)
    }

    @Test("si el saneado lo rechaza, no se guarda nada y el club sigue como estaba")
    func rejectedLeavesEverything() async throws {
        let (data, files) = (try await Self.seeded(), MemoryStore())
        await #expect(throws: PhotoRejection.notAnImage(declared: .png)) {
            try await Self.upload(data, files, id: UUID(), rejection: .notAnImage(declared: .png))
                .execute(bytes: [1], declared: .png, actor: Self.actor)
        }
        #expect(await files.files.isEmpty)
        #expect(await data.club?.crestKey == nil)
    }

    @Test("si apuntar la clave en el club falla, el fichero nuevo se borra: no queda uno que no usa nadie")
    func failingToRecordDeletesTheNewFile() async throws {
        let (data, files) = (IngestionStore(), MemoryStore())  // sin club: apuntar la clave falla
        await #expect(throws: ApplicationError.tenantNotProvisioned(slug: "celtic-castilla")) {
            try await Self.upload(data, files, id: UUID()).execute(bytes: [1], declared: .png, actor: Self.actor)
        }
        #expect(await files.files.isEmpty)
    }

    @Test("quitar el escudo lo quita del club y borra su fichero; sin escudo, no pasa nada")
    func deleteRemovesBoth() async throws {
        let old = PhotoKey.crest(club: Self.actor.clubSlug, id: UUID())
        let (data, files) = (try await Self.seeded(crestKey: old.value), MemoryStore())
        try await files.save([9], at: old)
        let delete = DeleteClubCrest(unitOfWork: FakeUnitOfWork(store: data), store: files)

        try await delete.execute(actor: Self.actor)
        #expect(await data.club?.crestKey == nil)
        #expect(await files.files[old.value] == nil)

        try await delete.execute(actor: Self.actor)
        #expect(await data.club?.crestKey == nil)
    }

    @Test("el fichero se entrega solo con un enlace que vale, y solo si es un escudo")
    func fileOnlyWithAValidCrestLink() async throws {
        let files = MemoryStore()
        let key = PhotoKey.crest(club: Self.actor.clubSlug, id: UUID())
        try await files.save([7], at: key)
        let get = GetClubCrestFile(store: files, clock: FixedClock(instant: Self.epoch))

        #expect(try await get.execute(file: key.file, expires: 1, signature: "buena", actor: Self.actor) == [7])
        #expect(try await get.execute(file: key.file, expires: 1, signature: "mala", actor: Self.actor) == nil)
        let photoName = "\(key.id.uuidString.lowercased()).jpg"
        #expect(try await get.execute(file: photoName, expires: 1, signature: "buena", actor: Self.actor) == nil)
    }
}
