import Foundation
import PackagePlugin

/// **Cada target declara lo que importa** (cabecera de `Package.swift`), y lo hace cumplir el build: un `import`
/// de un módulo que el target no declara es un error de compilación, en `swift build` y en Xcode (A-16·H-101).
///
/// SwiftPM deja importar cualquier módulo del grafo transitivo, y `MemberImportVisibility` no lo impide: restringe
/// los miembros, no el `import`. Así que un `import Domain` sin declarar compila mientras algún vecino lo arrastre,
/// y rompe con un *"no such module"* que no señala la causa el día que deja de arrastrarlo. La auditoría 003
/// encontró ocho targets así; la receta para verlo era manual, y nadie la pasó.
///
/// # La regla
///
/// - **Los targets del paquete, estrictos**: un `import Domain` exige `"Domain"` en las dependencias, aunque
///   llegue por otro.
/// - **Un producto de terceros declarado trae sus módulos**: con `AsyncHTTPClient` declarado, `import NIOCore`
///   vale, porque es parte de lo que ese producto ya mete. Se saca del grafo, sin tabla a mano.
/// - **Lo que no está en el grafo es del SDK** (`Foundation`, `Testing`, `Synchronization`…) y no se mira.
@main
struct DeclaredImportsPlugin: BuildToolPlugin {
    func createBuildCommands(context: PluginContext, target: any Target) throws -> [Command] {
        guard let target = target as? SourceModuleTarget else { return [] }

        var allowed: Set<String> = [target.name]
        for dependency in target.dependencies {
            switch dependency {
            case .target(let declared):
                allowed.insert(declared.name)
            case .product(let product):
                for module in product.targets {
                    allowed.insert(module.name)
                    allowed.formUnion(module.recursiveTargetDependencies.map(\.name))
                }
            @unknown default:
                break
            }
        }

        let graph = Self.modules(of: context.package)
        for file in target.sourceFiles(withSuffix: "swift") {
            let text = try String(contentsOf: file.url, encoding: .utf8)
            for (index, line) in text.split(separator: "\n", omittingEmptySubsequences: false).enumerated() {
                guard let module = Self.importedModule(in: line), graph.contains(module), !allowed.contains(module)
                else { continue }
                Diagnostics.error(
                    "\(target.name) importa \(module) sin declararlo en Package.swift (H-101)",
                    file: file.url.path(percentEncoded: false), line: index + 1)
            }
        }
        return []
    }

    /// Todos los módulos del grafo: los del paquete y los de cada dependencia, hasta el fondo.
    static func modules(of root: Package) -> Set<String> {
        var seen: Set<String> = [], modules: Set<String> = [], pending = [root]
        while let package = pending.popLast() {
            guard seen.insert(package.id).inserted else { continue }
            modules.formUnion(package.targets.map(\.name))
            pending.append(contentsOf: package.dependencies.map(\.package))
        }
        return modules
    }

    /// El módulo de una línea `import`, con sus formas: `@testable`, `@preconcurrency`, `public`, y la de un
    /// solo símbolo (`public import struct Foundation.Date`). `nil` si la línea no es un `import`.
    static func importedModule(in line: Substring) -> String? {
        var words = line.split(whereSeparator: \.isWhitespace)[...]
        while let first = words.first, first.hasPrefix("@") || ["public", "package", "internal", "fileprivate",
                                                                  "private"].contains(first) {
            words = words.dropFirst()
        }
        guard words.first == "import" else { return nil }
        words = words.dropFirst()
        if let kind = words.first, ["struct", "class", "enum", "protocol", "typealias", "func", "var", "let",
                                    "actor"].contains(kind) {
            words = words.dropFirst()
        }
        return words.first.map { String($0.split(separator: ".")[0]) }
    }
}
