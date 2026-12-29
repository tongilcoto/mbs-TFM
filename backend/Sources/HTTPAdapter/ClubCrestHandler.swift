public import APIContract
public import Application
import Domain
import Foundation
import OpenAPIRuntime

// Las tres operaciones del escudo del club (R14.7, `D-177`): subirlo, quitarlo y entregar el fichero por su enlace
// firmado. Como las de la foto (`PhotoHandler`): los errores de la imagen (400, 413) se devuelven aquí, con su
// detalle; el 415 lo da el código generado antes de llegar, y el middleware le pone su código.
extension APIHandler {

    public func uploadClubCrest(_ input: Operations.uploadClubCrest.Input) async throws
        -> Operations.uploadClubCrest.Output
    {
        let actor = try actors.currentActor()
        let (body, format): (HTTPBody, PhotoFormat) = switch input.body {
        case .jpeg(let body): (body, .jpeg)
        case .png(let body): (body, .png)
        }
        let bytes: [UInt8]
        do {
            bytes = try await [UInt8](collecting: body, upTo: Self.maxPhotoBytes)
        } catch {
            return .contentTooLarge(.init(body: .application_problem_plus_json(
                Self.problem(status: 413, code: .IMAGE_TOO_LARGE, title: "La imagen es demasiado grande",
                             detail: "pesa más de 5 MB"))))
        }
        let club: Club
        do {
            club = try await UploadClubCrest(unitOfWork: unitOfWork, store: photos, sanitizer: sanitizer, ids: ids)
                .execute(bytes: bytes, declared: format, actor: actor)
        } catch let rejection as PhotoRejection {
            switch rejection {
            case .notAnImage(let declared):
                return .badRequest(.init(body: .application_problem_plus_json(
                    Self.problem(status: 400, code: .NOT_AN_IMAGE, title: "No es una imagen",
                                 detail: "no es un \(declared == .jpeg ? "JPEG" : "PNG") que se pueda abrir"))))
            case .tooManyPoints(let width, let height):
                return .contentTooLarge(.init(body: .application_problem_plus_json(
                    Self.problem(status: 413, code: .IMAGE_TOO_LARGE, title: "La imagen es demasiado grande",
                                 detail: "tiene más de 30 millones de puntos (\(width) × \(height))"))))
            }
        }
        return .ok(.init(body: .json(club.toResponse(crestUrl: photoURL(club.crestKey)))))
    }

    public func deleteClubCrest(_ input: Operations.deleteClubCrest.Input) async throws
        -> Operations.deleteClubCrest.Output
    {
        let actor = try actors.currentActor()
        try await DeleteClubCrest(unitOfWork: unitOfWork, store: photos).execute(actor: actor)
        return .noContent(.init())
    }

    public func getClubCrestFile(_ input: Operations.getClubCrestFile.Input) async throws
        -> Operations.getClubCrestFile.Output
    {
        let actor = try actors.currentActor()
        let file = try await GetClubCrestFile(store: photos, clock: clock)
            .execute(file: input.path.crestKey, expires: input.query.expires, signature: input.query.signature,
                     actor: actor)
        guard let file else {
            // **La misma respuesta para todo lo que no vale** (`D-117`, punto 3): no dice qué claves hay.
            return .notFound(.init(body: .application_problem_plus_json(
                Self.problem(status: 404, code: .NOT_FOUND, title: "No se ha encontrado"))))
        }
        return .ok(.init(body: .png(HTTPBody(file))))
    }
}
