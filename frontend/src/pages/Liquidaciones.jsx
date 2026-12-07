import { useEffect, useState } from 'react';
import api from '../services/api';
import { toast, alertaError } from '../utils/alerts';

export default function Liquidaciones() {
  const [pendientes, setPendientes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [filtros, setFiltros] = useState({ desde: '', hasta: '' });
  const [seleccion, setSeleccion] = useState({ id_cita: '', metodo_pago: 'Efectivo' });
  const [detalleModal, setDetalleModal] = useState(null);

  const cargarDatos = async () => {
    try {
      const params = {};
      if (filtros.desde) params.desde = filtros.desde;
      if (filtros.hasta) params.hasta = filtros.hasta;

      const [resPend, resHist] = await Promise.all([
        api.get('/liquidaciones/pendientes'),
        api.get('/liquidaciones', { params })
      ]);
      setPendientes(resPend.data);
      setHistorial(resHist.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const citaSeleccionada = pendientes.find((c) => String(c.ID_CITA) === String(seleccion.id_cita));

  const handleGenerar = async (e) => {
    e.preventDefault();
    try {
      await api.post('/liquidaciones', seleccion);
      toast.fire({ icon: 'success', title: 'Liquidación interna emitida' });
      setSeleccion({ id_cita: '', metodo_pago: 'Efectivo' });
      cargarDatos();
    } catch (error) {
      alertaError(error.response?.data?.error || 'Error al generar la liquidación');
    }
  };

  const verDetalle = async (id) => {
    try {
      const res = await api.get(`/liquidaciones/${id}`);
      setDetalleModal(res.data);
    } catch (error) {
      alertaError('No se pudo cargar el detalle de la liquidación');
    }
  };

  const totalPeriodo = historial.reduce((acc, row) => acc + Number(row.TOTAL_GENERAL), 0);

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', color: '#1A202C' }}>Liquidación Interna</h1>
        <p style={{ color: '#718096' }}>Consolidación automática de consultas e insumos consumidos y cierre operativo de atenciones.</p>
      </div>

      <div className="form-card" style={{ marginBottom: '1.5rem' }}>
        <h3>Emitir Nueva Liquidación Interna</h3>
        <form onSubmit={handleGenerar} className="form-grid">
          <div className="form-group">
            <label>Cita Pendiente de Liquidación</label>
            <select className="form-control" value={seleccion.id_cita} onChange={(e) => setSeleccion({ ...seleccion, id_cita: e.target.value })} required>
              <option value="">Seleccione una cita...</option>
              {pendientes.map((c) => (
                <option key={c.ID_CITA} value={c.ID_CITA}>
                  Cita #{c.ID_CITA} — {c.PACIENTE} ({c.TUTOR}) — {c.TIPO_CITA}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Método de Pago Referencial</label>
            <select className="form-control" value={seleccion.metodo_pago} onChange={(e) => setSeleccion({ ...seleccion, metodo_pago: e.target.value })}>
              <option value="Efectivo">Efectivo</option>
              <option value="Tarjeta">Tarjeta</option>
              <option value="Yape / Plin">Yape / Plin</option>
              <option value="Transferencia">Transferencia</option>
            </select>
          </div>

          {citaSeleccionada && (
            <div className="col-span-2" style={{ background: '#F7FAFC', padding: '1rem', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <p><strong>Consulta ({citaSeleccionada.TIPO_CITA}):</strong> S/ {Number(citaSeleccionada.COSTO_CONSULTA).toFixed(2)}</p>
              <p><strong>Insumos FIFO consumidos:</strong> S/ {Number(citaSeleccionada.TOTAL_INSUMOS).toFixed(2)}</p>
              <p style={{ fontSize: '1.1rem', marginTop: '0.5rem', color: '#2A9D8F' }}>
                <strong>Total a Liquidar: S/ {(Number(citaSeleccionada.COSTO_CONSULTA) + Number(citaSeleccionada.TOTAL_INSUMOS)).toFixed(2)}</strong>
              </p>
            </div>
          )}

          <div className="form-actions col-span-2">
            <button type="submit" className="btn-primary">Generar y Cerrar Atención</button>
          </div>
        </form>
      </div>

      <div className="form-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h3 style={{ marginBottom: 0 }}>Historial de Liquidaciones (Total: S/ {totalPeriodo.toFixed(2)})</h3>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input type="date" className="form-control" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
            <input type="date" className="form-control" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
            <button type="button" className="btn-outline" onClick={cargarDatos}>Filtrar</button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#4a5568' }}>
                <th style={{ padding: '0.75rem' }}>N°</th>
                <th style={{ padding: '0.75rem' }}>Fecha</th>
                <th style={{ padding: '0.75rem' }}>Tutor</th>
                <th style={{ padding: '0.75rem' }}>Paciente</th>
                <th style={{ padding: '0.75rem' }}>Método</th>
                <th style={{ padding: '0.75rem' }}>Total (S/)</th>
                <th style={{ padding: '0.75rem' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {historial.map((h) => (
                <tr key={h.ID_LIQUIDACION} style={{ borderBottom: '1px solid #edf2f7' }}>
                  <td style={{ padding: '0.75rem', fontWeight: 600 }}>LIQ-{h.ID_LIQUIDACION}</td>
                  <td style={{ padding: '0.75rem' }}>{h.FECHA_EMISION}</td>
                  <td style={{ padding: '0.75rem' }}>{h.TUTOR}</td>
                  <td style={{ padding: '0.75rem' }}>{h.PACIENTE}</td>
                  <td style={{ padding: '0.75rem' }}>{h.METODO_PAGO}</td>
                  <td style={{ padding: '0.75rem', fontWeight: 600 }}>S/ {Number(h.TOTAL_GENERAL).toFixed(2)}</td>
                  <td style={{ padding: '0.75rem' }}>
                    <button className="btn-outline" onClick={() => verDetalle(h.ID_LIQUIDACION)}>Ver / Imprimir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detalleModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex',
          justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div className="form-card" style={{ width: '540px', maxWidth: '95%', backgroundColor: 'white' }}>
            <h3>Resumen de Liquidación Interna #LIQ-{detalleModal.cabecera.ID_LIQUIDACION}</h3>
            <p><strong>Fecha:</strong> {detalleModal.cabecera.FECHA_EMISION}</p>
            <p><strong>Tutor:</strong> {detalleModal.cabecera.TUTOR} (DNI: {detalleModal.cabecera.DNI})</p>
            <p><strong>Paciente:</strong> {detalleModal.cabecera.PACIENTE}</p>
            <p style={{ marginBottom: '1rem' }}><strong>Método de pago:</strong> {detalleModal.cabecera.METODO_PAGO}</p>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', marginBottom: '1rem' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '0.5rem' }}>Concepto</th>
                  <th style={{ padding: '0.5rem' }}>Cant.</th>
                  <th style={{ padding: '0.5rem' }}>P. Unit</th>
                  <th style={{ padding: '0.5rem' }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {detalleModal.items.map((it) => (
                  <tr key={it.ID_DETALLE} style={{ borderBottom: '1px solid #edf2f7' }}>
                    <td style={{ padding: '0.5rem' }}>{it.CONCEPTO}</td>
                    <td style={{ padding: '0.5rem' }}>{it.CANTIDAD}</td>
                    <td style={{ padding: '0.5rem' }}>S/ {Number(it.PRECIO_UNITARIO).toFixed(2)}</td>
                    <td style={{ padding: '0.5rem' }}>S/ {Number(it.SUBTOTAL).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p style={{ textAlign: 'right', fontSize: '1.15rem', fontWeight: 700, color: '#2A9D8F' }}>
              Total General: S/ {Number(detalleModal.cabecera.TOTAL_GENERAL).toFixed(2)}
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
              <button className="btn-primary" onClick={() => window.print()}>Imprimir</button>
              <button className="btn-danger-outline" onClick={() => setDetalleModal(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
