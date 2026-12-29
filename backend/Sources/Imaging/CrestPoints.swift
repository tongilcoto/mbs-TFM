/// Una imagen abierta **con su transparencia**: cuatro bytes por punto (rojo, verde, azul y opacidad), fila a fila
/// desde arriba. Es lo que el escudo necesita y la foto no (`D-177`): la foto se guarda en JPEG, sin transparencia.
struct CrestPoints {
    let width: Int
    let height: Int
    let rgba: [UInt8]

    /// Una foto ya abierta, opaca entera: así llega un escudo en JPEG.
    init(opaque points: Points) {
        width = points.width
        height = points.height
        var rgba = [UInt8](repeating: 255, count: points.width * points.height * 4)
        for i in 0 ..< points.width * points.height {
            rgba[4 * i] = points.rgb[3 * i]
            rgba[4 * i + 1] = points.rgb[3 * i + 1]
            rgba[4 * i + 2] = points.rgb[3 * i + 2]
        }
        self.rgba = rgba
    }

    init(width: Int, height: Int, rgba: [UInt8]) {
        self.width = width
        self.height = height
        self.rgba = rgba
    }

    /// Reduce como `Points.shrunk`, con la media de los puntos que caen en cada punto nuevo, pero **pesando el
    /// color por su opacidad**: un punto transparente no tiene color, y si contara el suyo (casi siempre negro)
    /// el borde del escudo saldría con un cerco oscuro.
    func shrunk(maxSide: Int) -> CrestPoints {
        let (w, h) = Points.target(width: width, height: height, maxSide: maxSide)
        guard (w, h) != (width, height) else { return self }
        var out = [UInt8](repeating: 0, count: w * h * 4)
        for y in 0 ..< h {
            let (y0, y1) = Points.span(y, of: h, over: height)
            for x in 0 ..< w {
                let (x0, x1) = Points.span(x, of: w, over: width)
                var (r, g, b, a) = (0, 0, 0, 0)
                for sy in y0 ..< y1 {
                    var s = (sy * width + x0) * 4
                    for _ in x0 ..< x1 {
                        let alpha = Int(rgba[s + 3])
                        r += Int(rgba[s]) * alpha; g += Int(rgba[s + 1]) * alpha; b += Int(rgba[s + 2]) * alpha
                        a += alpha
                        s += 4
                    }
                }
                let n = (y1 - y0) * (x1 - x0), d = (y * w + x) * 4
                if a > 0 {
                    out[d] = UInt8(r / a); out[d + 1] = UInt8(g / a); out[d + 2] = UInt8(b / a)
                }
                out[d + 3] = UInt8(a / n)
            }
        }
        return CrestPoints(width: w, height: h, rgba: out)
    }
}
