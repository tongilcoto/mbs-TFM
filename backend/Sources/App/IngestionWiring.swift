public import Application
public import Logging

/// **La ingesta, montada en un solo sitio** (A-18·H-112).
///
/// Tres conductores la lanzan —el comando `ingest` que dispara `launchd`, `POST /v1/ingestion-runs` y el `202`
/// del enganche— y antes cada uno la construía por su cuenta, con sus seis piezas. Lo que no es una pieza sino una
/// **política de la ingesta** —avisar en el log de las líneas mal escritas del fichero de duraciones, decisión 8
/// de *Mejora del acta*— lo aplicaba también cada uno, y el que se olvidara la perdía sin que nada fallase.
///
/// Vive en la raíz de composición porque el aviso necesita `Logging`, que `Application` no ve; y por eso
/// `LoggedMatchDurations` está aquí y no en `HTTPAdapter`, donde obligaba al comando de `launchd` a importar el
/// adaptador HTTP.
public enum IngestionWiring {
    public static func ingestClubCalendars(
        unitOfWork: any TenantUnitOfWork,
        federationClients: any FederationClientProvider,
        clock: any Clock,
        ids: any UUIDProvider,
        names: any NameDictionarySource,
        durations: any MatchDurationSource,
        logger: Logger
    ) -> IngestClubCalendars {
        IngestClubCalendars(
            unitOfWork: unitOfWork, federationClients: federationClients, clock: clock, ids: ids, names: names,
            durations: LoggedMatchDurations(durations, logger: logger))
    }
}
