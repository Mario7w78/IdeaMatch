/** Indicador del panel: valor actual y variación del mes (null si no hay datos). */
export interface MetricValue {
  value: number
  changeThisMonth: number | null
}

/** [HU40] Indicadores del panel de control del administrador (`GET /admin/metrics`). */
export interface AdminMetrics {
  users: MetricValue
  activeProjects: MetricValue
  /** % de postulaciones aceptadas sobre las resueltas; la variación está en puntos. */
  acceptanceRate: MetricValue
  openReports: MetricValue
  updatedAt: string
  /** true si el backend devolvió el último cálculo en caché. */
  stale: boolean
}

export interface AdminService {
  getMetrics(): Promise<AdminMetrics>
}
