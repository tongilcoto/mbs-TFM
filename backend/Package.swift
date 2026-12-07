// swift-tools-version:6.2
import PackageDescription

// ─────────────────────────────────────────────────────────────────────────────
// Un target por capa (LLD §2.2). El grafo de dependencias de abajo ES la Regla
// de dependencia: `Domain` no depende de nada, así que **no puede** importar
// Vapor ni Fluent aunque alguien lo intente — no compila. Ese es todo el punto
// de dividir el paquete así en vez de usar carpetas.
//
//   Run ─► App ─┬─► HTTPAdapter ─┬─► APIContract   (tipos generados del spec)
//               │                └─► Application
//               ├─► Persistence ────► Application
//               ├─► Federation ─────► Application   (adaptadores RFFM / FCF)
//               ├─► Storage ────────► Application   (el almacén de fotos, D-115)
//               ├─► ConfigFiles ────► Application   (los ficheros en caliente, D-145 y D-123)
//               ├─► Imaging ────────► Application   (el saneado de la foto, D-116)
//               ├─► Tenancy
//               └─► Application ────► Domain
//
// **Cada target declara lo que importa, aunque le llegue de gratis.** SwiftPM
// pone en la ruta de búsqueda todo el grafo transitivo, así que un `import
// Domain` compila sin declararlo si algún vecino ya lo arrastra. Funciona hasta
// que ese vecino deja de arrastrarlo, y entonces rompe **aquí** con un "no such
// module" que no señala la causa. Es dependencia real, se declara.
//
// **Y lo hace cumplir el build** (A-16·H-101): `DeclaredImportsPlugin`, colgado de todos los targets al final
// del fichero, convierte un `import` sin declarar en un error de compilación, en `swift build` y en Xcode. Antes
// era una receta a mano, y ocho targets se desviaron sin que nadie la pasara.
//
// Referencias `§x` → docs/API_y_BBDD LLD-001.md
// Referencias `D-nn` → docs/API_y_BBDD LLD-Anexo-Decisiones-Disenho-001.md
// ─────────────────────────────────────────────────────────────────────────────

/// Ajustes comunes a todos los targets.
///
/// **Swift 6 en todos, sin válvula de escape** (Plan de desarrollo §6): si Fluent
/// pelea con la concurrencia estricta se resuelve con aislamiento correcto, no
/// bajando el modo de lenguaje.
///
/// Lo que **no** se adopta y merece explicación: `defaultIsolation: MainActor`.
/// Es la recomendación moderna para *apps* — en un backend serializaría el
/// servidor entero en un actor.
let commonSwiftSettings: [SwiftSetting] = [
    .swiftLanguageMode(.v6),
    .enableUpcomingFeature("ExistentialAny"),        // SE-0335: `any` explícito
    .enableUpcomingFeature("MemberImportVisibility"), // SE-0444: sin imports transitivos
    .enableUpcomingFeature("InferIsolatedConformances"), // SE-0470
    .enableUpcomingFeature("NonisolatedNonsendingByDefault"), // SE-0461
]

let package = Package(
    name: "ClubBackend",
    platforms: [.macOS(.v15)],
    products: [
        // SwiftPM omite del grafo de build los targets que nadie consume, así que
        // `swift build --target X` sobre una hoja responde "no target named". Declarar
        // las capas como productos las hace construibles y testeables por separado,
        // que es justo como se trabaja una fase del plan (una capa cada vez).
        .library(name: "Domain", targets: ["Domain"]),
        .library(name: "Application", targets: ["Application"]),
        .library(name: "APIContract", targets: ["APIContract"]),
        .executable(name: "Run", targets: ["Run"]),
    ],
    dependencies: [
        .package(url: "https://github.com/vapor/vapor.git", from: "4.122.0"),
        .package(url: "https://github.com/vapor/fluent.git", from: "4.13.0"),
        .package(url: "https://github.com/vapor/fluent-postgres-driver.git", from: "2.12.0"),
        .package(url: "https://github.com/apple/swift-openapi-generator.git", from: "1.13.0"),
        .package(url: "https://github.com/apple/swift-openapi-runtime.git", from: "1.12.0"),
        .package(url: "https://github.com/vapor/swift-openapi-vapor.git", from: "1.1.0"),
        // F5: el transporte HTTP real de los adaptadores de federación. Ya
        // estaba en el grafo —Vapor depende de él—, pero `Federation` no puede
        // usarlo de gratis: cada target declara lo que importa (ver arriba).
        //
        // **No es Vapor.** La regla de §2.2 para este target es que no arrastre
        // el framework web ni el ORM; un cliente HTTP de servidor es justo lo que
        // un adaptador secundario que habla con una API ajena necesita.
        .package(url: "https://github.com/swift-server/async-http-client.git", from: "1.36.0"),
        // A-4/H-27: lo que corre detrás de un `202` no tiene otra salida que el
        // log — la respuesta ya salió, la fila de `D-85` vive en la base (que es
        // justo lo que falla en el caso malo) y el código de salida de `D-86` es
        // del comando, no del servidor.
        //
        // Igual que `async-http-client` arriba: **ya estaba en el grafo** —Vapor
        // depende de él y además lo re-exporta— y aun así se declara. Dos razones,
        // y la segunda es la de siempre: `MemberImportVisibility` no acepta
        // miembros llegados por re-export, y cada target declara lo que importa.
        .package(url: "https://github.com/apple/swift-log.git", from: "1.15.0"),
        // D-109: la herramienta que escribe en Swift los nombres de cada lista lee el catálogo, que es YAML. Ya
        // estaba en el grafo —lo usa `swift-openapi-generator`— y se declara, como todo lo que se importa.
        .package(url: "https://github.com/jpsim/Yams.git", from: "6.2.0"),
        // D-116: el saneado de la foto, escrito en Swift y sin nada que instalar en el Mac ni en el contenedor.
        // Apache 2.0 las dos, como las dos pequeñas que traen (mirado en la R6.8). **Solo las ve `Imaging`.**
        .package(url: "https://github.com/tayloraswift/swift-jpeg.git", from: "2.1.0"),
        .package(url: "https://github.com/tayloraswift/swift-png.git", from: "4.5.2"),
        // D-117: la firma del enlace de la foto (HMAC-SHA256). **Ya estaba en el grafo** —Vapor depende de
        // ella— y se declara, como todo lo que se importa. Solo la ve `Storage`.
        .package(url: "https://github.com/apple/swift-crypto.git", from: "4.5.1"),
        // H-101: `Persistence` escribe SQL a mano con `FluentSQL`, y le llegaba **por el driver de Postgres**, que
        // no usa. Lo destapó el plugin de los `import` al quitar el driver. Ya estaba en el grafo —lo traen Fluent y
        // el driver— y se declara, como todo lo que se importa.
        .package(url: "https://github.com/vapor/fluent-kit.git", from: "1.57.0"),
    ],
    targets: [
        // ── Núcleo ────────────────────────────────────────────────────────────
        // Sin dependencias, y es deliberado: es lo que hace cumplir §2.2.
        .target(
            name: "Domain",
            swiftSettings: commonSwiftSettings
        ),

        // Casos de uso y puertos (§4.3). Solo conoce el Dominio.
        .target(
            name: "Application",
            dependencies: ["Domain"],
            swiftSettings: commonSwiftSettings
        ),

        // ── Contrato ──────────────────────────────────────────────────────────
        // Tipos y `APIProtocol` generados del spec por el plugin (D-65). El
        // fichero vive aquí dentro porque es donde el plugin lo espera.
        .target(
            name: "APIContract",
            dependencies: [
                .product(name: "OpenAPIRuntime", package: "swift-openapi-runtime"),
            ],
            swiftSettings: commonSwiftSettings,
            plugins: [
                .plugin(name: "OpenAPIGenerator", package: "swift-openapi-generator"),
                // D-109: los nombres en español de cada lista, al lado de los tipos, de `x-enum-names`.
                .plugin(name: "EnumNamesPlugin"),
            ]
        ),

        // D-109: la herramienta de los nombres. La lógica, en una biblioteca sin ficheros ni red, que se prueba
        // sola; el programa solo lee y escribe; y el *plugin* lo lanza al compilar `APIContract`.
        .target(
            name: "EnumNamesCore",
            dependencies: [.product(name: "Yams", package: "Yams")],
            swiftSettings: commonSwiftSettings
        ),
        .executableTarget(
            name: "EnumNamesTool",
            dependencies: ["EnumNamesCore"],
            swiftSettings: commonSwiftSettings
        ),
        .plugin(
            name: "EnumNamesPlugin",
            capability: .buildTool(),
            dependencies: ["EnumNamesTool"]
        ),

        // H-101: el que hace cumplir la regla de la cabecera —cada target declara lo que importa— en cada build.
        // Se cuelga de todos los targets al final del fichero, no a mano en cada uno: un target nuevo la recibe solo.
        .plugin(
            name: "DeclaredImportsPlugin",
            capability: .buildTool()
        ),

        // ── Adaptadores ───────────────────────────────────────────────────────
        // Primario (driving): traduce DTO generado ↔ dominio e invoca casos de uso.
        .target(
            name: "HTTPAdapter",
            dependencies: [
                "APIContract",
                "Application",
                "Domain",
                "Tenancy",
                .product(name: "OpenAPIRuntime", package: "swift-openapi-runtime"),
                .product(name: "Vapor", package: "vapor"),
                // H-27: la única salida del trabajo que sobrevive a su respuesta.
                .product(name: "Logging", package: "swift-log"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // Secundario (driven): implementa los puertos de salida con Fluent.
        .target(
            name: "Persistence",
            dependencies: [
                "Application",
                "Domain",
                "Tenancy",
                .product(name: "Fluent", package: "fluent"),
                .product(name: "FluentSQL", package: "fluent-kit"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // Secundario (driven): el puerto `FederationClient` (§4.3) contra las APIs
        // de las federaciones. **Un target para las dos**, igual que `Persistence`
        // es uno para todos los repositorios: la capa es la misma.
        //
        // No depende de Vapor ni de Fluent, y es a propósito: lo que hace es
        // parsear texto ajeno (Anexo RFFM §F.15). El transporte HTTP entra por
        // un protocolo, así que los tests corren **sin red** (Plan §4.1: F2 es
        // «unit puro»).
        .target(
            name: "Federation",
            dependencies: [
                "Application", "Domain",
                .product(name: "AsyncHTTPClient", package: "async-http-client"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // Secundario (driven): el puerto `PhotoStore` (D-115). Hoy, una carpeta del
        // disco; en la R16, Supabase Storage, en esta misma pieza. Aparte del
        // saneado porque cambian por motivos distintos (R6.8).
        .target(
            name: "Storage",
            dependencies: ["Application", .product(name: "Crypto", package: "swift-crypto")],
            swiftSettings: commonSwiftSettings
        ),

        // Secundario (driven): los puertos `MatchDurationSource` y `NameDictionarySource`. Leen los dos ficheros
        // de texto que se cambian en caliente (`D-145`, `D-123`) y le pasan su texto al Dominio. **Aparte del
        // almacén de fotos** (A-16·H-107): cuando las fotos pasen a Supabase (R16), estos siguen en disco.
        .target(
            name: "ConfigFiles",
            dependencies: ["Application", "Domain"],
            swiftSettings: commonSwiftSettings
        ),

        // Secundario (driven): el puerto `PhotoSanitizer` (D-116). **La única pieza
        // que ve las dos librerías de imágenes**: cambiarlas es cambiar esta.
        .target(
            name: "Imaging",
            dependencies: [
                "Application",
                .product(name: "JPEG", package: "swift-jpeg"),
                .product(name: "PNG", package: "swift-png"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // ── Infraestructura ───────────────────────────────────────────────────
        // Plano de control de tenancy (§6). No es dominio: `public.tenants` es
        // infraestructura y no debe confundirse con la entidad `Club` (§4.7).
        .target(
            name: "Tenancy",
            dependencies: [
                .product(name: "Fluent", package: "fluent"),
                .product(name: "FluentPostgresDriver", package: "fluent-postgres-driver"),
                .product(name: "Vapor", package: "vapor"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // Raíz de composición: es el único sitio donde se cablean las capas.
        .target(
            name: "App",
            dependencies: [
                "APIContract",
                "Application",
                "Domain",
                // **F6 cuelga `Federation` de `App`**, y hasta ahora no colgaba:
                // desde F2 lo mantenía en el grafo de build su target de tests,
                // porque el adaptador no tenía llamante. El job de ingesta es ese
                // llamante (§2.3-b), y la raíz de composición es el único sitio
                // donde el puerto y su implementación se conocen.
                "ConfigFiles",
                "Federation",
                "HTTPAdapter",
                "Imaging",
                "Persistence",
                "Storage",
                "Tenancy",
                .product(name: "Vapor", package: "vapor"),
                .product(name: "Fluent", package: "fluent"),
                .product(name: "FluentPostgresDriver", package: "fluent-postgres-driver"),
                // El transporte que registra los handlers (`VaporTransport`): lo usa la raíz, no el adaptador.
                .product(name: "OpenAPIVapor", package: "swift-openapi-vapor"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        .executableTarget(
            name: "Run",
            dependencies: ["App", .product(name: "Vapor", package: "vapor")],
            swiftSettings: commonSwiftSettings
        ),

        // ── Tests, uno por nivel de la pirámide (§8.1) ─────────────────────────
        // Niveles 1 y 2: cero I/O, y por eso son los que se ejecutan siempre.
        .testTarget(
            name: "DomainTests",
            dependencies: ["Domain"],
            swiftSettings: commonSwiftSettings
        ),
        .testTarget(
            name: "EnumNamesTests",
            dependencies: ["EnumNamesCore"],
            swiftSettings: commonSwiftSettings
        ),
        .testTarget(
            name: "ApplicationTests",
            dependencies: ["Application", "Domain"],
            swiftSettings: commonSwiftSettings
        ),
        // Andamiaje de test. **No entra en ningún `product`**: solo lo consumen
        // los targets de test, así que no viaja al binario de producción.
        .target(
            name: "TestSupport",
            dependencies: [
                "App", "Application", "Domain", "HTTPAdapter", "Persistence", "Storage", "Tenancy",
                .product(name: "Fluent", package: "fluent"),
                .product(name: "FluentPostgresDriver", package: "fluent-postgres-driver"),
                .product(name: "Vapor", package: "vapor"),
            ],
            swiftSettings: commonSwiftSettings
        ),

        // Nivel 1 sobre el adaptador de federación: parseo puro contra los
        // volcados reales de `docs/Federation APIs examples/`, **sin red y sin
        // Docker**. Los *fixtures* viajan como recurso del target.
        .testTarget(
            name: "FederationTests",
            dependencies: ["Federation", "Application", "Domain"],
            resources: [.copy("Fixtures")],
            swiftSettings: commonSwiftSettings
        ),

        // Las dos piezas de la foto (R6.8), **sin Docker**: el saneado trabaja con
        // bytes en memoria, y el almacén, con una carpeta temporal de cada test.
        .testTarget(
            name: "ImagingTests",
            dependencies: [
                "Imaging", "Application",
                .product(name: "JPEG", package: "swift-jpeg"),
                .product(name: "PNG", package: "swift-png"),
            ],
            swiftSettings: commonSwiftSettings
        ),
        .testTarget(
            name: "StorageTests",
            dependencies: ["Storage", "Application", "Domain"],
            swiftSettings: commonSwiftSettings
        ),
        .testTarget(
            name: "ConfigFilesTests",
            dependencies: ["ConfigFiles", "Application", "Domain"],
            swiftSettings: commonSwiftSettings
        ),

        // `HostSlugExtractor` es lógica **pura** aunque viva en infraestructura:
        // la extracción del slug de §6.1 no toca red ni BD, así que se prueba en
        // el nivel barato y **corre sin Docker**.
        .testTarget(
            name: "TenancyTests",
            dependencies: ["Tenancy", .product(name: "Vapor", package: "vapor")],
            swiftSettings: commonSwiftSettings
        ),
        // Niveles 3 y 4: Postgres real en contenedor efímero, nunca SQLite (§8.1).
        .testTarget(
            name: "PersistenceTests",
            dependencies: [
                "Application", "Domain", "Persistence", "Tenancy", "App", "TestSupport",
                // F5: la pasada de punta a punta pasa el **parser real** por
                // encima de los volcados reales antes de escribir en Postgres.
                // Sin esta dependencia el test tendría que inventarse el
                // calendario, que es justo lo que no demostraría nada.
                "Federation",
                .product(name: "Fluent", package: "fluent"),
                .product(name: "Vapor", package: "vapor"),
            ],
            swiftSettings: commonSwiftSettings
        ),
        .testTarget(
            name: "APITests",
            dependencies: [
                "App",
                "APIContract",
                "Domain",
                "Persistence",
                "TestSupport",
                "Tenancy",
                // F6: los tests del disparador falsean el `FederationClient`.
                "Application",
                "HTTPAdapter",
                // H-107: los dos lectores de los ficheros en caliente, que antes venían con `Storage`.
                "ConfigFiles",
                .product(name: "Fluent", package: "fluent"),
                .product(name: "VaporTesting", package: "vapor"),
            ],
            swiftSettings: commonSwiftSettings
        ),
    ]
)

// H-101: el plugin de los `import`, en todos los targets con código. Aquí y no en cada `.target(...)` para que
// ninguno se quede fuera por olvido, que es justo la clase de fallo que vigila.
for target in package.targets where [.regular, .test, .executable].contains(target.type) {
    target.plugins = (target.plugins ?? []) + [.plugin(name: "DeclaredImportsPlugin")]
}
