import Application
import PNG
import Testing

@testable import Imaging

/// El saneado del escudo del club (`D-177`, R14.7), **sin Docker**: el de la foto (`D-116`) **con dos diferencias**,
/// que son lo que se prueba aquí: se guarda en **PNG**, conservando la transparencia, y se reduce a **256 puntos**.
/// Lo que comparte con la foto (comprobar el formato, el tope de puntos) se prueba una vez por cada camino.
@Suite("Imaging · R14.7 · el saneado del escudo")
struct CrestSanitizerTests {

    let sanitizer = LibraryPhotoSanitizer()
    typealias F = PhotoFixtures

    struct Decoded {
        let width: Int
        let height: Int
        let pixels: [PNG.RGBA<UInt8>]
    }

    /// Lo que sale tiene que ser un PNG: si no, esto falla.
    static func decodePNG(_ bytes: [UInt8]) throws -> Decoded {
        var blob = F.Blob(bytes)
        let image = try PNG.Image.decompress(stream: &blob)
        return Decoded(width: image.size.x, height: image.size.y, pixels: image.unpack(as: PNG.RGBA<UInt8>.self))
    }

    /// Un PNG con las primeras `clearRows` filas transparentes (la mitad, si no se dice) y las demás, rojas y
    /// opacas: como un escudo con aire encima. `clear` es el color que lo transparente guarda por dentro.
    static func halfTransparent(
        width: Int, height: Int, clearRows: Int? = nil, clear: (UInt8, UInt8, UInt8) = (0, 0, 0)
    ) throws -> [UInt8] {
        let points = (0 ..< width * height).map { i in
            i / width < clearRows ?? (height / 2)
                ? PNG.RGBA<UInt8>(clear.0, clear.1, clear.2, 0) : PNG.RGBA<UInt8>(255, 0, 0, 255)
        }
        let image = PNG.Image(packing: points, size: (width, height), layout: .init(format: .rgba8(palette: [], fill: nil)))
        var blob = F.Blob([])
        try image.compress(stream: &blob, level: 0)
        return blob.data
    }

    @Test("el escudo se guarda en PNG, reducido a 256 en el lado largo y sin deformarlo")
    func shrinksToAPNG() throws {
        let wide = try Self.decodePNG(try sanitizer.sanitizeCrest(try F.png(width: 600, height: 300), declared: .png))
        #expect((wide.width, wide.height) == (256, 128))
        let tall = try Self.decodePNG(try sanitizer.sanitizeCrest(try F.jpeg(width: 400, height: 800), declared: .jpeg))
        #expect((tall.width, tall.height) == (128, 256))
    }

    @Test("el escudo pequeño no se agranda")
    func neverEnlarges() throws {
        let small = try Self.decodePNG(try sanitizer.sanitizeCrest(try F.png(width: 100, height: 80), declared: .png))
        #expect((small.width, small.height) == (100, 80))
    }

    @Test("lo transparente sigue transparente, y lo opaco, opaco y de su color")
    func keepsTransparency() throws {
        let out = try Self.decodePNG(try sanitizer.sanitizeCrest(try Self.halfTransparent(width: 512, height: 512), declared: .png))
        #expect((out.width, out.height) == (256, 256))
        let top = out.pixels[10 * 256 + 128], bottom = out.pixels[240 * 256 + 128]
        #expect(top.a == 0)
        #expect(bottom.a == 255)
        #expect((bottom.r, bottom.g, bottom.b) == (255, 0, 0))
    }

    @Test("el borde entre lo transparente y lo opaco sale a media opacidad y de su color, sin cerco",
          arguments: [(UInt8(0), UInt8(0), UInt8(0)), (0, 0, 255)])
    func noFringe(clear: (UInt8, UInt8, UInt8)) throws {
        // De 512 a 256, cada fila sale de dos. **Con 255 transparentes, impar, la fila 127 mezcla una de cada**:
        // con un número par ninguna fila se mezclaría y esto no probaría nada. Lo transparente guarda por dentro
        // negro o azul, y ninguno de los dos puede teñir el rojo.
        let png = try Self.halfTransparent(width: 512, height: 512, clearRows: 255, clear: clear)
        let out = try Self.decodePNG(try sanitizer.sanitizeCrest(png, declared: .png))
        let edge = out.pixels[127 * 256 + 128]
        #expect(edge.a == 127)
        #expect((edge.r, edge.g, edge.b) == (255, 0, 0))
    }

    @Test("un escudo en JPEG sale opaco")
    func jpegIsOpaque() throws {
        let out = try Self.decodePNG(try sanitizer.sanitizeCrest(try F.jpeg(width: 64, height: 64), declared: .jpeg))
        #expect(out.pixels.allSatisfy { $0.a == 255 })
    }

    @Test("un JPEG que dice ser PNG no es una imagen, y uno enorme se rechaza antes de abrirlo")
    func rejections() throws {
        #expect(throws: PhotoRejection.notAnImage(declared: .png)) {
            try sanitizer.sanitizeCrest(try F.jpeg(width: 64, height: 64), declared: .png)
        }
        #expect(throws: PhotoRejection.tooManyPoints(width: 20_000, height: 20_000)) {
            try sanitizer.sanitizeCrest(F.pngHeader(width: 20_000, height: 20_000), declared: .png)
        }
    }
}
