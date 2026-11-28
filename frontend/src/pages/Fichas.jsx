import { useCallback, useEffect, useState } from 'react';
import { BsFileEarmarkMedicalFill, BsPaperclip, BsPencil, BsTrash } from 'react-icons/bs';
import { api } from '../api.js';
import { Boton, Campo, INPUT, INPUT_BASE, Tarjeta, useAlerta } from '../ui.jsx';

const VACIO = {
  mascota: '', veterinario: '', cita: '', anamnesis: '', diagnostico: '', tratamiento: '',
  receta_medica: '', examenes_solicitados: '', requiere_vacuna_control: false, nombre_control_futuro: '',
};

export default function Fichas({ params }) {
  const mostrarAlerta = useAlerta();
  const [fichas, setFichas] = useState([]);
  const [mascotas, setMascotas] = useState([]);
  const [vets, setVets] = useState([]);
  const [citas, setCitas] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(VACIO);
  const [archivo, setArchivo] = useState(null);
  const [claveArchivo, setClaveArchivo] = useState(0);
  const [editandoFichaId, setEditandoFichaId] = useState(null);

  const formularioInicial = useCallback((listaMascotas, listaVets) => ({
    ...VACIO,
    mascota: listaMascotas[0] ? String(listaMascotas[0].id) : '',
    veterinario: listaVets[0] ? String(listaVets[0].id) : '',
  }), []);

  const cargarFichas = useCallback(async (reiniciar = false) => {
    try {
      const [listaFichas, listaMascotas, listaVets, listaCitas] = await Promise.all([
        api('/api/fichas/'), api('/api/mascotas/'), api('/api/veterinarios/'), api('/api/citas/'),
      ]);
      setFichas(listaFichas);
      setMascotas(listaMascotas);
      setVets(listaVets);
      setCitas(listaCitas);
      if (reiniciar) {
        const base = formularioInicial(listaMascotas, listaVets);
        // Si viene redirigido desde el botón "Atender Ficha" de la Agenda
        if (params.get('mascota_id')) base.mascota = params.get('mascota_id');
        if (params.get('vet_id')) base.veterinario = params.get('vet_id');
        if (params.get('cita_id')) base.cita = params.get('cita_id');
        setForm(base);
      }
    } catch (e) {
      mostrarAlerta(e.message, 'danger');
    }
  }, [formularioInicial, mostrarAlerta, params]);

  useEffect(() => {
    cargarFichas(true);
  }, [cargarFichas]);

  const campo = (n) => ({ value: form[n], onChange: (e) => setForm({ ...form, [n]: e.target.value }) });
  const q = busqueda.toLowerCase();
  const filtradas = fichas.filter((f) => f.mascota_nombre.toLowerCase().includes(q) || f.diagnostico.toLowerCase().includes(q));
  const citasProgramadas = citas.filter((c) => c.estado === 'PROGRAMADA' || String(c.id) === String(form.cita));

  async function subirAdjunto(id) {
    // Eva 4: el examen se guarda en Amazon S3 (bucket privado y cifrado)
    const datos = new FormData();
    datos.append('archivo_adjunto', archivo);
    await api(`/api/fichas/${id}/adjunto/`, { method: 'POST', body: datos });
  }

  function limpiarArchivo() {
    setArchivo(null);
    setClaveArchivo((k) => k + 1);
  }

  async function guardar(e) {
    e.preventDefault();
    try {
      let id = editandoFichaId;
      if (editandoFichaId) {
        await api(`/api/fichas/${editandoFichaId}/`, {
          method: 'PATCH',
          body: {
            veterinario: form.veterinario, anamnesis: form.anamnesis, diagnostico: form.diagnostico,
            tratamiento: form.tratamiento, receta_medica: form.receta_medica, examenes_solicitados: form.examenes_solicitados,
          },
        });
      } else {
        const creada = await api('/api/fichas/', { method: 'POST', body: { ...form, cita: form.cita ? form.cita : null } });
        id = creada.id;
      }
      let texto = editandoFichaId ? 'Ficha clínica actualizada.' : 'Ficha clínica guardada exitosamente.';
      if (archivo) {
        try {
          await subirAdjunto(id);
          texto += ' Examen adjunto subido a S3.';
        } catch (err) {
          mostrarAlerta(`La ficha se guardó, pero el archivo fue rechazado: ${err.message}`, 'warning');
          cancelarEdicionFicha();
          cargarFichas();
          return;
        }
      }
      cancelarEdicionFicha();
      mostrarAlerta(texto);
      cargarFichas();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  function editarFicha(f) {
    setEditandoFichaId(f.id);
    setForm({
      ...VACIO, mascota: String(f.mascota), veterinario: f.veterinario ? String(f.veterinario) : '', cita: f.cita ? String(f.cita) : '',
      anamnesis: f.anamnesis, diagnostico: f.diagnostico, tratamiento: f.tratamiento,
      receta_medica: f.receta_medica || '', examenes_solicitados: f.examenes_solicitados || '',
    });
    limpiarArchivo();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelarEdicionFicha() {
    setEditandoFichaId(null);
    setForm(formularioInicial(mascotas, vets));
    limpiarArchivo();
  }

  async function eliminarFicha(id) {
    if (!window.confirm('¿Confirmas la eliminación de esta ficha clínica?')) return;
    try {
      await api(`/api/fichas/${id}/`, { method: 'DELETE' });
      mostrarAlerta('Ficha eliminada.', 'warning');
      cargarFichas();
    } catch (err) {
      mostrarAlerta(err.message, 'danger');
    }
  }

  // La mascota, la cita y el recordatorio automático no se modifican al editar
  const bloqueado = !!editandoFichaId;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Tarjeta className="self-start lg:col-span-5">
        <h6 className="mb-4 flex items-center font-bold"><BsFileEarmarkMedicalFill className="mr-2 text-[#0d6efd]" />{editandoFichaId ? `Editando Ficha #${editandoFichaId}` : 'Emitir Nueva Ficha Clínica'}</h6>
        <form onSubmit={guardar}>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <Campo etiqueta="Paciente">
              <select className={INPUT} required disabled={bloqueado} {...campo('mascota')}>
                {mascotas.map((m) => <option key={m.id} value={m.id}>{m.nombre} (Tutor: {m.tutor_nombre})</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Veterinario Tratante">
              <select className={INPUT} required {...campo('veterinario')}>
                {vets.map((v) => <option key={v.id} value={v.id}>Dr(a). {v.nombre_completo}</option>)}
              </select>
            </Campo>
          </div>
          <Campo etiqueta="Cita Asociada (Opcional)">
            <select className={INPUT} disabled={bloqueado} {...campo('cita')}>
              <option value="">Atención directa sin cita previa</option>
              {citasProgramadas.map((c) => <option key={c.id} value={c.id}>{c.fecha} {c.bloque_horario} - {c.mascota_nombre}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Anamnesis / Síntomas"><textarea rows={2} className={INPUT} required {...campo('anamnesis')} /></Campo>
          <Campo etiqueta="Diagnóstico Clínico"><textarea rows={2} className={INPUT} required {...campo('diagnostico')} /></Campo>
          <Campo etiqueta="Tratamiento Indicado"><textarea rows={2} className={INPUT} required {...campo('tratamiento')} /></Campo>
          <Campo etiqueta="Receta Médica"><textarea rows={2} className={INPUT} {...campo('receta_medica')} /></Campo>
          <Campo etiqueta="Exámenes Solicitados"><textarea rows={2} className={INPUT} {...campo('examenes_solicitados')} /></Campo>
          <Campo etiqueta="Examen adjunto (PDF/JPG/PNG, máx. 5 MB) — se guarda en Amazon S3">
            <input key={claveArchivo} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setArchivo(e.target.files[0] || null)}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#e7f1ff] file:px-3 file:py-1.5 file:font-semibold file:text-[#0d6efd]" />
          </Campo>
          <label className="my-2 flex items-center gap-2 text-sm font-bold text-[#0d6efd]">
            <input type="checkbox" className="h-4 w-8 accent-[#0d6efd]" disabled={bloqueado} checked={form.requiere_vacuna_control}
              onChange={(e) => setForm({ ...form, requiere_vacuna_control: e.target.checked })} />
            Agendar recordatorio automático en 30 días
          </label>
          <input className={`${INPUT} mb-4`} placeholder="Detalle del próximo control o vacuna" disabled={bloqueado} {...campo('nombre_control_futuro')} />
          <Boton variante="primary" type="submit" className="w-full">{editandoFichaId ? 'Guardar Cambios' : 'Registrar Ficha Clínica'}</Boton>
          {editandoFichaId && <Boton variante="outline-secondary" className="mt-2 w-full" onClick={cancelarEdicionFicha}>Cancelar edición</Boton>}
        </form>
      </Tarjeta>

      <Tarjeta className="lg:col-span-7">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h6 className="font-bold">Historial Clínico Digital de Pacientes</h6>
          <input className={`${INPUT_BASE} w-1/2 py-1 text-sm`} placeholder="Filtrar por mascota o diagnóstico..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <div className="flex flex-col gap-4">
          {filtradas.map((f) => (
            <div key={f.id} className="rounded-lg border border-[#dee2e6] bg-[#f8f9fa] p-4 shadow-sm">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h6 className="font-bold text-[#0d6efd]">Ficha #{f.id} - {f.mascota_nombre} <small className="font-normal text-[#6c757d]">(Tutor: {f.tutor_nombre})</small></h6>
                <div className="flex items-center gap-1">
                  <span className="mr-1 rounded-md bg-[#212529] px-2 py-0.5 text-xs font-bold text-white">{f.fecha_formateada} | Dr(a). {f.veterinario_nombre || 'N/A'}</span>
                  <Boton chico variante="outline-primary" onClick={() => editarFicha(f)} title="Editar"><BsPencil /></Boton>
                  <Boton chico variante="outline-danger" onClick={() => eliminarFicha(f.id)} title="Eliminar"><BsTrash /></Boton>
                </div>
              </div>
              <div className="grid gap-2 text-sm md:grid-cols-2">
                <div><strong>Anamnesis:</strong> {f.anamnesis}</div>
                <div><strong>Diagnóstico:</strong> {f.diagnostico}</div>
                <div className="md:col-span-2"><strong>Tratamiento:</strong> {f.tratamiento}</div>
                {f.receta_medica && <div className="text-[#198754]"><strong>Receta Médica:</strong> {f.receta_medica}</div>}
                {f.examenes_solicitados && <div className="text-[#0d6efd]"><strong>Exámenes:</strong> {f.examenes_solicitados}</div>}
                {f.archivo_adjunto && (
                  <div className="md:col-span-2">
                    <a href={f.archivo_adjunto} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#0d6efd] underline">
                      <BsPaperclip /> Ver examen adjunto (S3)
                    </a>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </Tarjeta>
    </div>
  );
}
