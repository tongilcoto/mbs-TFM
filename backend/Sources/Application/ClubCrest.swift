public import Domain
public import struct Foundation.Date

// El escudo del club (`D-177`, R14.7): subirlo, quitarlo y entregar el fichero por su enlace firmado. Usa el
// almacén y la firma de la foto (`D-115`, `D-117`) y su propio saneado (`PhotoSanitizer.sanitizeCrest`). A
// diferencia de la foto, **un escudo solo es del club**: el fichero de antes se borra siempre, sin preguntar si lo
// usa alguien más.

/// **Sube o cambia el escudo del club.** En este orden, como la foto: sanear y guardar el fichero **fuera** de la
/// transacción (lo caro, y lo que no se deshace con ella); apuntar la clave en el club; y, con eso hecho, borrar el
/// fichero de antes. Si apuntar falla, se borra el nuevo: no queda un fichero que no usa nadie.
public struct UploadClubCrest: Sendable {
    private let unitOfWork: any TenantUnitOfWork
    private let store: any PhotoStore
    private let sanitizer: any PhotoSanitizer
    private let ids: any UUIDProvider

    public init(unitOfWork: any TenantUnitOfWork, store: any PhotoStore, sanitizer: any PhotoSanitizer,
                ids: any UUIDProvider) {
        self.unitOfWork = unitOfWork
        self.store = store
        self.sanitizer = sanitizer
        self.ids = ids
    }

    public func execute(bytes: [UInt8], declared: PhotoFormat, actor: ActorContext) async throws -> Club {
        let clean = try sanitizer.sanitizeCrest(bytes, declared: declared)
        // **Una clave nueva en cada subida** (`D-177`): con una fija, un escudo cambiado seguiría saliendo el viejo
        // mientras dure su enlace.
        let key = PhotoKey.crest(club: actor.clubSlug, id: ids.next())
        try await store.save(clean, at: key)

        let stored: (club: Club, before: String?)
        do {
            stored = try await unitOfWork.withRepositories(actor: actor) { repositories in
                guard let club = try await repositories.clubs.current() else {
                    throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
                }
                try await repositories.clubs.saveCrest(key.value)
                return (try club.withCrest(key.value), club.crestKey)
            }
        } catch {
            try? await store.delete(key)
            throw error
        }
        // Lo que falle aquí no se devuelve: el escudo ya está puesto, y un fichero de más no estorba.
        if let before = stored.before, let old = PhotoKey(before) { try? await store.delete(old) }
        return stored.club
    }
}

/// **Quita el escudo del club**: la clave a nulo y su fichero, borrado. Sin escudo, no hace nada (idempotente).
public struct DeleteClubCrest: Sendable {
    private let unitOfWork: any TenantUnitOfWork
    private let store: any PhotoStore

    public init(unitOfWork: any TenantUnitOfWork, store: any PhotoStore) {
        self.unitOfWork = unitOfWork
        self.store = store
    }

    public func execute(actor: ActorContext) async throws {
        let before = try await unitOfWork.withRepositories(actor: actor) { repositories -> String? in
            guard let club = try await repositories.clubs.current() else {
                throw ApplicationError.tenantNotProvisioned(slug: actor.clubSlug.value)
            }
            guard let key = club.crestKey else { return nil }
            try await repositories.clubs.saveCrest(nil)
            return key
        }
        if let before, let old = PhotoKey(before) { try? await store.delete(old) }
    }
}

/// **El fichero del escudo, si el enlace vale** (`getClubCrestFile`, solo con la carpeta del disco, como
/// `GetPlayerPhotoFile`). `nil` para todo lo que no vale —el fichero no existe, la firma no es la buena, ha
/// caducado, o lo que se pide no es un escudo—, sin decir por qué.
public struct GetClubCrestFile: Sendable {
    private let store: any PhotoStore
    private let clock: any Clock

    public init(store: any PhotoStore, clock: any Clock) {
        self.store = store
        self.clock = clock
    }

    public func execute(file: String, expires: Int64, signature: String, actor: ActorContext) async throws
        -> [UInt8]?
    {
        guard let key = PhotoKey("\(actor.clubSlug.value)/crests/\(file)") else { return nil }
        return try await store.readSigned(key, expires: expires, signature: signature, now: clock.now())
    }
}
