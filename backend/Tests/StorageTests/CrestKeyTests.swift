import Application
import Domain
import Foundation
import Testing

@testable import Storage

/// La clave del escudo del club y su enlace (`D-177`, R14.7), **sin Docker**. El escudo usa el almacén y la firma
/// de la foto (`D-115`, `D-117`); lo que cambia es **dónde** queda el fichero y **a qué ruta** apunta su enlace, y
/// que una clave de foto y una de escudo no se puedan confundir.
@Suite("Storage · R14.7 · la clave y el enlace del escudo")
struct CrestKeyTests {

    static let now = Date(timeIntervalSince1970: 1_794_700_000)
    static let club = try! Slug("celtic-castilla")
    let signer = PhotoLinkSigner(secret: "secreto", prefix: "/api")

    @Test("la clave del escudo es <club>/crests/<código>.png, y se vuelve a leer igual")
    func crestKeyShape() throws {
        let id = UUID()
        let key = PhotoKey.crest(club: Self.club, id: id)
        #expect(key.value == "celtic-castilla/crests/\(id.uuidString.lowercased()).png")
        #expect(PhotoKey(key.value) == key)
        #expect(PhotoKey(PhotoKey(club: Self.club, id: id).value)?.kind == .playerPhoto)
    }

    @Test("una clave que mezcla las dos formas, o que sale de la carpeta, no se lee",
          arguments: [
              "celtic-castilla/CODE.png",
              "celtic-castilla/crests/CODE.jpg",
              "celtic-castilla/fotos/CODE.png",
              "celtic-castilla/crests/../CODE.png",
              "celtic-castilla/crests/CODE.png/x",
          ])
    func mixedKeysAreRejected(_ raw: String) {
        #expect(PhotoKey(raw.replacingOccurrences(of: "CODE", with: UUID().uuidString.lowercased())) == nil)
    }

    @Test("el enlace del escudo va a /v1/club-crests/<código>.png, con su firma, y caduca en una hora")
    func crestLink() throws {
        let key = PhotoKey.crest(club: Self.club, id: UUID())
        let link = signer.link(to: key, now: Self.now)
        let components = try #require(URLComponents(string: link))
        let items = components.queryItems ?? []
        let expires = try #require(items.first { $0.name == "expires" }?.value.flatMap { Int64($0) })
        let signature = try #require(items.first { $0.name == "signature" }?.value)
        #expect(components.path == "/api/v1/club-crests/\(key.id.uuidString.lowercased()).png")
        #expect(signer.isValid(key, expires: expires, signature: signature, now: Self.now))
        // La firma es de la clave entera: la del escudo no vale para la foto del mismo código.
        #expect(!signer.isValid(PhotoKey(club: Self.club, id: key.id), expires: expires, signature: signature, now: Self.now))
    }

    @Test("el fichero del escudo queda en <carpeta>/<club>/crests/<código>.png")
    func crestFile() async throws {
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent("tfm-escudos-\(UUID().uuidString)", isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = DiskPhotoStore(folder: folder, signer: signer)
        let key = PhotoKey.crest(club: Self.club, id: UUID())
        try await store.save([0x89, 0x50, 0x4E, 0x47], at: key)
        let file = folder.appendingPathComponent("celtic-castilla/crests/\(key.id.uuidString.lowercased()).png")
        #expect(FileManager.default.fileExists(atPath: file.path))
        #expect(try await store.read(key) == [0x89, 0x50, 0x4E, 0x47])
    }
}
