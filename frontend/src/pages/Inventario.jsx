import { useEffect, useState } from 'react';
import api from '../services/api';
import { toast, alertaError } from '../utils/alerts';

export default function Inventario() {
  const [insumos, setInsumos] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [alertas, setAlertas] = useState({ lotes_por_vencer: [], stock_critico: [] });
  const [citas, setCitas] = useState([]);

  const [nuevoInsumo, setNuevoInsumo] = useState({
    nombre: '',
    categoria: 'Antibiótico',
    unidad_medida: 'Unidad',
    precio_unitario: '',
    stock_minimo: 5
  });

  const [nuevoLote, setNuevoLote] = useState({
    id_insumo: '',
    codigo_lote: '',
    cantidad_inicial: '',
    fecha_vencimiento: ''
  });

  const [consumoFifo, setConsumoFifo] = useState({
    id_insumo: '',
    cantidad: '',
    id_cita: '',
    observacion: ''
  });

  const cargarDatos = async () => {
    try {
      const [resInsumos, resLotes, resAlertas, resCitas] = await Promise.all([
        api.get('/inventario/insumos'),
        api.get('/inventario/lotes'),
        api.get('/inventario/alertas'),
        api.get('/liquidaciones/pendientes')
      ]);
      setInsumos(resInsumos.data);
      setLotes(resLotes.data);
      setAlertas(resAlertas.data);
      setCitas(resCitas.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleCrearInsumo = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventario/insumos', nuevoInsumo);
      toast.fire({ icon: 'success', title: 'Insumo registrado correctamente' });
      setNuevoInsumo({ nombre: '', categoria: 'Antibiótico', unidad_medida: 'Unidad', precio_unitario: '', stock_minimo: 5 });
      cargarDatos();
    } catch (error) {
      alertaError(error.response?.data?.error || 'Error al registrar insumo');
    }
  };

  const handleRegistrarLote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventario/lotes', nuevoLote);
      toast.fire({ icon: 'success', title: 'Lote ingresado al inventario' });
      setNuevoLote({ id_insumo: '', codigo_lote: '', cantidad_inicial: '', fecha_vencimiento: '' });
      cargarDatos();
    } catch (error) {
      alertaError(error.response?.data?.error || 'Error al registrar lote');
    }
  };

  const handleDescuentoFifo = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/inventario/descuento-fifo', consumoFifo);
      toast.fire({ icon: 'success', title: res.data.mensaje });
      setConsumoFifo({ id_insumo: '', cantidad: '', id_cita: '', observacion: '' });
      cargarDatos();
    } catch (error) {
      alertaError(error.response?.data?.error || 'Error al descontar stock FIFO');
    }
  };

  const badgeStyle = (estado) => {
    if (estado === 'Vencido') return { background: '#FED7D7', color: '#9B2C2C', padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 600 };
    if (estado === 'Por vencer') return { background: '#FEFCBF', color: '#975A16', padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 600 };
    return { background: '#C6F6D5', color: '#22543D', padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 600 };
  };

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '2rem', color: '#1A202C' }}>Inventario Clínico</h1>
        <p style={{ color: '#718096' }}>Control de fármacos por lote, descuento automático FIFO y alertas de caducidad.</p>
      </div>

      {(alertas.lotes_por_vencer.length > 0 || alertas.stock_critico.length > 0) && (
        <div className="form-card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid #DD6B20', background: '#FFFAF0' }}>
          <h3 style={{ marginBottom: '0.75rem', color: '#9C4221' }}>Alertas de Inventario</h3>
          {alertas.lotes_por_vencer.map((a) => (
            <p key={a.ID_LOTE} style={{ fontSize: '0.9rem', color: '#7B341E', marginBottom: '0.25rem' }}>
              Lote <strong>{a.CODIGO_LOTE}</strong> ({a.INSUMO}) — Stock: {a.CANTIDAD_DISPONIBLE} — Vence: {a.FECHA_VENCIMIENTO} ({a.DIAS_RESTANTES < 0 ? 'Vencido' : `${a.DIAS_RESTANTES} días`})
            </p>
          ))}
          {alertas.stock_critico.map((s) => (
            <p key={s.ID_INSUMO} style={{ fontSize: '0.9rem', color: '#9B2C2C', marginBottom: '0.25rem' }}>
              Stock crítico en <strong>{s.INSUMO}</strong> — Disponible: {s.STOCK_DISPONIBLE} (Mínimo: {s.STOCK_MINIMO})
            </p>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <div className="form-card">
          <h3>Registrar Nuevo Insumo</h3>
          <form onSubmit={handleCrearInsumo} className="form-grid">
            <div className="form-group col-span-2">
              <label>Nombre del Fármaco / Insumo</label>
              <input className="form-control" value={nuevoInsumo.nombre} onChange={(e) => setNuevoInsumo({ ...nuevoInsumo, nombre: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Categoría</label>
              <select className="form-control" value={nuevoInsumo.categoria} onChange={(e) => setNuevoInsumo({ ...nuevoInsumo, categoria: e.target.value })}>
                <option value="Antibiótico">Antibiótico</option>
                <option value="Vacuna">Vacuna</option>
                <option value="Antiinflamatorio">Antiinflamatorio</option>
                <option value="Desparasitante">Desparasitante</option>
                <option value="Material Médico">Material Médico</option>
              </select>
            </div>
            <div className="form-group">
              <label>Unidad de Medida</label>
              <input className="form-control" value={nuevoInsumo.unidad_medida} onChange={(e) => setNuevoInsumo({ ...nuevoInsumo, unidad_medida: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Precio Unitario (S/)</label>
              <input type="number" step="0.01" className="form-control" value={nuevoInsumo.precio_unitario} onChange={(e) => setNuevoInsumo({ ...nuevoInsumo, precio_unitario: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Stock Mínimo</label>
              <input type="number" className="form-control" value={nuevoInsumo.stock_minimo} onChange={(e) => setNuevoInsumo({ ...nuevoInsumo, stock_minimo: e.target.value })} required />
            </div>
            <div className="form-actions col-span-2">
              <button type="submit" className="btn-primary">Guardar Insumo</button>
            </div>
          </form>
        </div>

        <div className="form-card">
          <h3>Ingresar Lote al Inventario</h3>
          <form onSubmit={handleRegistrarLote} className="form-grid">
            <div className="form-group col-span-2">
              <label>Insumo Clínico</label>
              <select className="form-control" value={nuevoLote.id_insumo} onChange={(e) => setNuevoLote({ ...nuevoLote, id_insumo: e.target.value })} required>
                <option value="">Seleccione un insumo...</option>
                {insumos.map((i) => (
                  <option key={i.ID_INSUMO} value={i.ID_INSUMO}>{i.NOMBRE} ({i.UNIDAD_MEDIDA})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Código de Lote</label>
              <input className="form-control" value={nuevoLote.codigo_lote} onChange={(e) => setNuevoLote({ ...nuevoLote, codigo_lote: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Cantidad Inicial</label>
              <input type="number" step="0.01" className="form-control" value={nuevoLote.cantidad_inicial} onChange={(e) => setNuevoLote({ ...nuevoLote, cantidad_inicial: e.target.value })} required />
            </div>
            <div className="form-group col-span-2">
              <label>Fecha de Vencimiento</label>
              <input type="date" className="form-control" value={nuevoLote.fecha_vencimiento} onChange={(e) => setNuevoLote({ ...nuevoLote, fecha_vencimiento: e.target.value })} required />
            </div>
            <div className="form-actions col-span-2">
              <button type="submit" className="btn-primary">Registrar Lote</button>
            </div>
          </form>
        </div>
      </div>

      <div className="form-card" style={{ marginBottom: '1.5rem' }}>
        <h3>Consumo en Consultorio </h3>
        <form onSubmit={handleDescuentoFifo} className="form-grid">
          <div className="form-group">
            <label>Insumo a Consumir</label>
            <select className="form-control" value={consumoFifo.id_insumo} onChange={(e) => setConsumoFifo({ ...consumoFifo, id_insumo: e.target.value })} required>
              <option value="">Seleccione un insumo...</option>
              {insumos.map((i) => (
                <option key={i.ID_INSUMO} value={i.ID_INSUMO}>{i.NOMBRE} — Stock vigente: {i.STOCK_DISPONIBLE}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Cantidad</label>
            <input type="number" step="0.01" className="form-control" value={consumoFifo.cantidad} onChange={(e) => setConsumoFifo({ ...consumoFifo, cantidad: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Vincular a Cita (Opcional para Liquidación)</label>
            <select className="form-control" value={consumoFifo.id_cita} onChange={(e) => setConsumoFifo({ ...consumoFifo, id_cita: e.target.value })}>
              <option value="">Sin vincular a cita</option>
              {citas.map((c) => (
                <option key={c.ID_CITA} value={c.ID_CITA}>Cita #{c.ID_CITA} — {c.PACIENTE} ({c.FECHA_CITA})</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Observación</label>
            <input className="form-control" value={consumoFifo.observacion} onChange={(e) => setConsumoFifo({ ...consumoFifo, observacion: e.target.value })} placeholder="Ej. Aplicado en consulta" />
          </div>
          <div className="form-actions col-span-2">
            <button type="submit" className="btn-primary">Aplicar Descuento FIFO</button>
          </div>
        </form>
      </div>

      <div className="form-card">
        <h3>Lotes Registrados </h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#4a5568' }}>
                <th style={{ padding: '0.75rem' }}>Lote</th>
                <th style={{ padding: '0.75rem' }}>Insumo</th>
                <th style={{ padding: '0.75rem' }}>Disponible</th>
                <th style={{ padding: '0.75rem' }}>Ingreso</th>
                <th style={{ padding: '0.75rem' }}>Vencimiento</th>
                <th style={{ padding: '0.75rem' }}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {lotes.map((l) => (
                <tr key={l.ID_LOTE} style={{ borderBottom: '1px solid #edf2f7' }}>
                  <td style={{ padding: '0.75rem', fontWeight: 600 }}>{l.CODIGO_LOTE}</td>
                  <td style={{ padding: '0.75rem' }}>{l.INSUMO}</td>
                  <td style={{ padding: '0.75rem' }}>{l.CANTIDAD_DISPONIBLE} / {l.CANTIDAD_INICIAL} {l.UNIDAD_MEDIDA}</td>
                  <td style={{ padding: '0.75rem' }}>{l.FECHA_INGRESO}</td>
                  <td style={{ padding: '0.75rem' }}>{l.FECHA_VENCIMIENTO}</td>
                  <td style={{ padding: '0.75rem' }}><span style={badgeStyle(l.ESTADO_LOTE)}>{l.ESTADO_LOTE}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
