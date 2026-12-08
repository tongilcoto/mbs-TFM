public import Application
public import Domain
public import Logging

/// Las duraciones del partido (`D-145`), con **las líneas mal escritas del fichero al log**, como aviso (decisión 8 de
/// la mini-fase «Mejora del acta»): una línea mala no se usa, y así no se pierde sin que se sepa. Solo en el camino de
/// la ingesta, que lee el fichero una vez por pasada; la cabecera del acta lo lee sin avisar, para no llenar el log
/// cada vez que se abre una.
public struct LoggedMatchDurations: MatchDurationSource {
    private let source: any MatchDurationSource
    private let logger: Logger

    public init(_ source: any MatchDurationSource, logger: Logger) {
        self.source = source
        self.logger = logger
    }

    public func read() -> MatchDurations? {
        let durations = source.read()
        for problem in durations?.problems ?? [] {
            logger.warning("duraciones-partido: la línea \(problem.line) no se usa (\(problem.reason)): \(problem.text)")
        }
        return durations
    }
}
