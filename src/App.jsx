//src/App.jsx
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Play,
  Square,
  Headphones,
  CheckCircle2,
  RotateCcw,
  ChevronDown,
  Copy,
  Check,
} from "lucide-react";

const PREGUNTA =
  "¡Hola! Muchas gracias por elegir Automotriz R&R. Para seguir mejorando, nos gustaría saber: ¿qué tan satisfecho se encuentra con su experiencia en general, considerando la facilidad para agendar su cita, la atención de su asesor y la relación entre el precio y la calidad del servicio recibido? Agradecemos mucho su tiempo y sus comentarios. Su opinión nos ayuda a brindarle un mejor servicio cada día. ¡Gracias por su confianza y que tenga un excelente día!";

const API = (import.meta.env.VITE_API_URL || "https://crm.grupoautomotrizryr.com").replace(/\/+$/, "");
const AGENCIA = import.meta.env.VITE_ENCUESTA_AGENCIA || "CBA";

// Clases completas para que Tailwind las detecte durante la compilación.
const ALTURAS = [
  "h-1", "h-2", "h-3", "h-4", "h-5", "h-6",
  "h-7", "h-8", "h-9", "h-10", "h-11", "h-12",
];

const BARRAS = [1, 2, 4, 2, 6, 8, 5, 9, 11, 7, 9, 5, 7, 4, 3, 2, 1];

function VisualizadorAudio({ activo, grabando, respuesta }) {
  const [alturas, setAlturas] = useState(BARRAS);

  useEffect(() => {
    if (!activo) return;

    const intervalo = setInterval(() => {
      setAlturas(BARRAS.map((altura) =>
        Math.floor(Math.random() * (altura + 1))
      ));
    }, 140);

    return () => clearInterval(intervalo);
  }, [activo]);

  return (
    <div aria-hidden="true" className="relative flex h-14 items-center justify-center gap-[5px] overflow-hidden sm:gap-2">
      <span className={`absolute inset-x-0 top-1/2 h-px ${grabando ? "bg-red-200" : respuesta ? "bg-emerald-200" : "bg-[#D6E3F2]"}`} />
      {BARRAS.map((altura, index) => (
        <span
          key={index}
          className={`relative w-[3px] shrink-0 rounded-full transition-[height,background-color] duration-150 ease-in-out sm:w-1 ${ALTURAS[activo ? alturas[index] : altura]
            } ${grabando ? "bg-red-500" : respuesta ? (index < 3 || index > BARRAS.length - 4 ? "bg-emerald-300" : "bg-emerald-600") : index < 3 || index > BARRAS.length - 4 ? "bg-[#9ABFDD]" : "bg-[#0066B3]"}`}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [reproduciendo, setReproduciendo] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [reproduciendoRespuesta, setReproduciendoRespuesta] = useState(false);
  const [solicitando, setSolicitando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [audioGrabado, setAudioGrabado] = useState("");
  const [error, setError] = useState("");
  const [mostrarTranscripcionPregunta, setMostrarTranscripcionPregunta] = useState(false);
  const [mostrarTranscripcionRespuesta, setMostrarTranscripcionRespuesta] = useState(false);
  const [transcripcion, setTranscripcion] = useState("");
  const [avisoTranscripcion, setAvisoTranscripcion] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [consentimiento, setConsentimiento] = useState(false);
  const [envio, setEnvio] = useState("pendiente");
  const [errorEnvio, setErrorEnvio] = useState("");

  const grabador = useRef(null);
  const respuestaAudio = useRef(null);
  const agradecimiento = useRef(null);
  const flujoAudio = useRef(null);
  const fragmentos = useRef([]);
  const urlAudio = useRef("");
  const reproductor = useRef(null);
  const audioPregunta = useRef(null);
  const montado = useRef(false);
  const reconocimiento = useRef(null);
  const grabacionActiva = useRef(false);
  const transcripcionFinal = useRef("");
  const transcripcionParcial = useRef("");
  const temporizadorCopiado = useRef(null);

  const enviando = envio === "enviando";
  const ocupado = grabando || solicitando || procesando || enviando;
  const ondaActiva = reproduciendo || grabando || reproduciendoRespuesta;
  const estado = grabando
    ? `Grabando · ${formatearTiempo(segundos)}`
    : reproduciendo
      ? "Reproduciendo pregunta"
      : solicitando
        ? "Esperando permiso del micrófono"
        : procesando
          ? "Preparando tu grabación"
          : reproduciendoRespuesta
            ? "Reproduciendo tu respuesta"
            : audioGrabado
              ? "Respuesta grabada"
              : "Listo para comenzar";

  // Contador de grabación.
  useEffect(() => {
    if (!grabando) return;

    const inicio = performance.now();
    const intervalo = setInterval(() => {
      setSegundos(Math.floor((performance.now() - inicio) / 1000));
    }, 1000);

    const limite = setTimeout(() => {
      if (grabador.current?.state === "recording") grabador.current.stop();
    }, 299_000);
    return () => {
      clearInterval(intervalo);
      clearTimeout(limite);
    };
  }, [grabando]);

  useEffect(() => {
    if (envio === "enviado") agradecimiento.current?.focus();
  }, [envio]);

  // Liberar recursos al desmontar el componente.
  useEffect(() => {
    montado.current = true;

    const audio = new Audio(`${import.meta.env.BASE_URL}pregunta.mp3`);
    audio.preload = "auto";

    const alReproducir = () => {
      if (montado.current) setReproduciendo(true);
    };
    const alPausar = () => {
      if (montado.current) setReproduciendo(false);
    };
    const alFinalizar = () => {
      audio.currentTime = 0;
      if (montado.current) setReproduciendo(false);
    };
    const alError = () => {
      audio.pause();
      audio.currentTime = 0;
      if (montado.current) {
        setReproduciendo(false);
        setError("No se pudo cargar o reproducir la pregunta.");
      }
    };

    audio.addEventListener("playing", alReproducir);
    audio.addEventListener("pause", alPausar);
    audio.addEventListener("ended", alFinalizar);
    audio.addEventListener("error", alError);
    audioPregunta.current = audio;

    return () => {
      montado.current = false;

      audio.removeEventListener("playing", alReproducir);
      audio.removeEventListener("pause", alPausar);
      audio.removeEventListener("ended", alFinalizar);
      audio.removeEventListener("error", alError);
      audio.pause();
      audio.currentTime = 0;
      audio.removeAttribute("src");
      audio.load();
      audioPregunta.current = null;

      if (reconocimiento.current) {
        reconocimiento.current._descartar = true;
        try {
          reconocimiento.current.abort();
        } catch {
          // El reconocimiento ya estaba detenido.
        }
        reconocimiento.current = null;
      }

      grabacionActiva.current = false;

      if (temporizadorCopiado.current) {
        clearTimeout(temporizadorCopiado.current);
      }

      if (grabador.current) {
        grabador.current.onstop = null;

        if (grabador.current.state !== "inactive") {
          grabador.current.stop();
        }
      }

      flujoAudio.current?.getTracks().forEach((track) => {
        track.stop();
      });

      if (urlAudio.current) {
        URL.revokeObjectURL(urlAudio.current);
      }
    };
  }, []);

  function formatearTiempo(tiempo) {
    const minutos = Math.floor(tiempo / 60);
    const segundosRestantes = tiempo % 60;

    return `${String(minutos).padStart(2, "0")}:${String(
      segundosRestantes
    ).padStart(2, "0")}`;
  }

  function detenerPregunta() {
    const audio = audioPregunta.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setReproduciendo(false);
  }

  async function reproducirPregunta() {
    setError("");

    const audio = audioPregunta.current;
    if (!audio) {
      setError("Tu navegador no permite reproducir la pregunta.");
      return;
    }

    if (reproduciendo) {
      detenerPregunta();
      return;
    }

    if (grabando || solicitando || procesando) return;

    reproductor.current?.pause();
    setReproduciendoRespuesta(false);

    audio.pause();
    audio.currentTime = 0;

    try {
      setReproduciendo(true);
      await audio.play();
    } catch (errorAudio) {
      if (errorAudio?.name === "AbortError") return;
      audio.pause();
      audio.currentTime = 0;
      setReproduciendo(false);
      setError("No se pudo reproducir la pregunta.");
    }
  }

  function detenerReconocimiento(descartar = false) {
    const actual = reconocimiento.current;

    if (!actual) return;

    reconocimiento.current = null;

    if (descartar) {
      actual._descartar = true;
    }

    try {
      actual.stop();
    } catch {
      try {
        actual.abort();
      } catch {
        // El reconocimiento ya estaba detenido.
      }
    }
  }

  function iniciarReconocimiento() {
    const Reconocimiento =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!Reconocimiento) {
      setAvisoTranscripcion(
        "Tu navegador no admite el reconocimiento de voz. La grabación se conserva."
      );
      return;
    }

    try {
      const rec = new Reconocimiento();
      if (!("processLocally" in rec)) {
        setAvisoTranscripcion("La grabación se transcribirá después de enviarla.");
        return;
      }
      rec.processLocally = true;
      let fallo = false;

      rec.lang = "es-MX";
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (evento) => {
        if (rec._descartar) return;

        let final = transcripcionFinal.current;
        let parcial = "";

        for (let i = evento.resultIndex; i < evento.results.length; i++) {
          const resultado = evento.results[i];

          if (resultado.isFinal) {
            final += `${resultado[0].transcript} `;
          } else {
            parcial += resultado[0].transcript;
          }
        }

        transcripcionFinal.current = final;
        transcripcionParcial.current = parcial;

        if (montado.current) {
          setTranscripcion(`${final}${parcial}`.replace(/\s+/g, " ").trim());
        }
      };

      rec.onerror = (evento) => {
        if (rec._descartar || ["aborted", "no-speech"].includes(evento.error)) {
          return;
        }

        if (["not-allowed", "service-not-allowed"].includes(evento.error)) {
          fallo = true;
          if (montado.current) {
            setAvisoTranscripcion(
              "No se permitió el reconocimiento de voz. La grabación se conserva."
            );
          }
        } else if (montado.current) {
          fallo = true;
          setAvisoTranscripcion(
            "No se pudo transcribir la respuesta. La grabación se conserva."
          );
        }
      };

      rec.onend = () => {
        if (reconocimiento.current !== rec) return;

        if (grabacionActiva.current && !fallo && !rec._descartar) {
          try {
            rec.start();
          } catch {
            reconocimiento.current = null;
          }
        } else {
          reconocimiento.current = null;
        }
      };

      reconocimiento.current = rec;
      setAvisoTranscripcion("");
      rec.start();
    } catch {
      setAvisoTranscripcion(
        "No se pudo iniciar la transcripción. La grabación se conserva."
      );
    }
  }

  async function copiarTranscripcion() {
    if (!transcripcion) return;

    try {
      await navigator.clipboard.writeText(transcripcion);
      setCopiado(true);
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = transcripcion;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        setCopiado(true);
      } catch {
        return;
      }
    }

    if (temporizadorCopiado.current) {
      clearTimeout(temporizadorCopiado.current);
    }

    temporizadorCopiado.current = setTimeout(() => {
      if (montado.current) setCopiado(false);
    }, 2000);
  }

  function eliminarGrabacion() {
    detenerReconocimiento(true);

    reproductor.current?.pause();
    setReproduciendoRespuesta(false);

    if (urlAudio.current) {
      URL.revokeObjectURL(urlAudio.current);
      urlAudio.current = "";
    }

    transcripcionFinal.current = "";
    transcripcionParcial.current = "";
    setTranscripcion("");
    setMostrarTranscripcionRespuesta(false);
    setAvisoTranscripcion("");
    setCopiado(false);

    setAudioGrabado("");
    setSegundos(0);
    respuestaAudio.current = null;
    setConsentimiento(false);
    setErrorEnvio("");
  }

  async function iniciarGrabacion() {
    setError("");
    setSolicitando(true);

    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        !window.MediaRecorder
      ) {
        throw new Error("Grabación no disponible");
      }

      detenerPregunta();
      reproductor.current?.pause();
      setReproduciendoRespuesta(false);
      detenerReconocimiento(true);

      const flujo = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      if (!montado.current) {
        flujo.getTracks().forEach((track) => track.stop());
        return;
      }

      flujoAudio.current = flujo;

      const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"]
        .find((mime) => MediaRecorder.isTypeSupported?.(mime));
      const mediaRecorder = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
      let inicio;

      eliminarGrabacion();

      grabador.current = mediaRecorder;
      fragmentos.current = [];

      mediaRecorder.ondataavailable = (evento) => {
        if (evento.data.size > 0) {
          fragmentos.current.push(evento.data);
        }
      };

      mediaRecorder.onstop = () => {
        grabacionActiva.current = false;
        detenerReconocimiento();

        const audio = new Blob(fragmentos.current, {
          type: (mediaRecorder.mimeType || fragmentos.current[0]?.type || "")
            .replace(/^video\/(webm|mp4)/, "audio/$1"),
        });

        if (audio.size > 0) {
          respuestaAudio.current = {
            audio,
            duracion: Math.max(0.1, Math.min(300, (performance.now() - inicio) / 1000)),
          };
          urlAudio.current = URL.createObjectURL(audio);
          setAudioGrabado(urlAudio.current);
        } else {
          setError("No se pudo obtener la grabación.");
        }

        flujo.getTracks().forEach((track) => track.stop());

        flujoAudio.current = null;

        setGrabando(false);
        setProcesando(false);
      };

      mediaRecorder.onerror = () => {
        grabacionActiva.current = false;
        detenerReconocimiento(true);
        setError("Ocurrió un error durante la grabación.");
      };

      inicio = performance.now();
      mediaRecorder.start();

      grabacionActiva.current = true;
      setGrabando(true);
      iniciarReconocimiento();
    } catch {
      grabacionActiva.current = false;
      detenerReconocimiento(true);

      flujoAudio.current?.getTracks().forEach((track) => {
        track.stop();
      });

      flujoAudio.current = null;

      if (montado.current) {
        setError(
          "No fue posible acceder al micrófono. Verifica los permisos de tu navegador."
        );
      }
    } finally {
      if (montado.current) {
        setSolicitando(false);
      }
    }
  }

  function detenerGrabacion() {
    if (grabador.current?.state === "recording") {
      setProcesando(true);
      grabador.current.stop();
      setGrabando(false);
    }
  }

  async function enviarRespuesta(evento) {
    evento.preventDefault();
    if (!respuestaAudio.current || !consentimiento || ocupado) return;

    const { audio, duracion } = respuestaAudio.current;
    if (audio.size > 10 * 1024 * 1024) {
      setErrorEnvio("La grabación supera los 10 MB. Graba una respuesta más corta.");
      return;
    }

    setEnvio("enviando");
    setErrorEnvio("");
    reproductor.current?.pause();
    detenerPregunta();
    const datos = new FormData();
    datos.append("archivo", audio, "respuesta");
    datos.append("duracion_segundos", duracion.toFixed(2));
    datos.append("consentimiento", "true");
    datos.append("agencia", AGENCIA);
    datos.append("transcripcion", transcripcion);

    try {
      const respuesta = await fetch(`${API}/api/public/encuestas/voz/`, {
        method: "POST",
        body: datos,
      });
      if (respuesta.status === 429) {
        throw new Error("Se alcanzó el límite de envíos. Espera unos minutos y vuelve a intentarlo.");
      }
      if (respuesta.status === 404) {
        throw new Error("El envío de encuestas aún no está habilitado. Tu grabación sigue en esta página.");
      }
      if (respuesta.status === 400 || respuesta.status === 413) {
        const detalle = await respuesta.json().catch(() => ({}));
        const mensaje = Object.values(detalle).flat().find((valor) => typeof valor === "string");
        throw new Error(mensaje || "No se pudo aceptar la grabación. Intenta grabar de nuevo.");
      }
      if (respuesta.status !== 201) throw new Error();
      eliminarGrabacion();
      setEnvio("enviado");
    } catch (error) {
      setErrorEnvio(error instanceof TypeError || !error.message
        ? "No pudimos guardar tu respuesta. Tu grabación sigue en esta página; intenta enviarla de nuevo."
        : error.message);
      setEnvio("pendiente");
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-white font-sans text-[#001E50] antialiased sm:bg-[#F2F5F8]">
      {/* Encabezado Volkswagen */}
      <header className="bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3.5 sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/vw_dark.png" alt="Volkswagen" className="size-10 shrink-0 object-contain sm:size-12" />
            <div className="h-8 w-px shrink-0 bg-slate-200" />
            <div className="min-w-0">
              <p className="text-sm font-semibold sm:text-base">Volkswagen</p>
              <p className="text-[11px] leading-tight text-slate-600 sm:text-xs">Grupo Automotriz R&amp;R</p>
            </div>
          </div>
          <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#131E5C] p-1.5 sm:size-12">
            <img src="/ryr.png" alt="Grupo Automotriz R&R" className="size-full object-contain" />
          </div>
        </div>
      </header>

      {/* Una sola columna, también en escritorio */}
      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col sm:px-6 sm:py-8">
        <div className="flex flex-1 flex-col overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-[#DCE4EF] sm:shadow-[0_16px_48px_-24px_rgba(0,30,80,0.24)]">
          {/* Presentación breve: sin ilustraciones grandes en móvil */}
          <section className="relative isolate overflow-hidden bg-[#001E50] px-5 py-5 text-white sm:px-10 sm:py-8">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden sm:block">
              <div className="absolute inset-y-0 right-0 w-3/5 bg-[url('/header-vw.png')] bg-cover bg-right opacity-25" />
              <div className="absolute inset-0 bg-linear-to-r from-[#001E50] via-[#001E50]/95 to-[#001E50]/30" />
            </div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-100 sm:text-xs">Encuesta de satisfacción</p>
            <h1 className="mt-2 text-[32px] font-light leading-[1.08] tracking-[-0.035em] sm:text-[44px]">
              Tu experiencia<br />
              <span className="font-bold">nos mueve.</span>
            </h1>
            <p className="mt-3 max-w-lg text-[13px] leading-relaxed text-blue-100 sm:text-sm">
              Queremos seguir mejorando cada detalle de tu visita. Tu opinión nos ayuda a ofrecerte un mejor servicio.
            </p>
            <div aria-hidden="true" className="mt-4 h-0.5 w-10 bg-[#00B0F0]" />
          </section>

          {envio === "enviado" ? (
            <section className="flex-1 px-5 py-8 sm:px-10 sm:py-12">
              <CheckCircle2 size={32} className="mb-4 text-emerald-600" aria-hidden="true" />
              <h2 ref={agradecimiento} tabIndex={-1} className="text-2xl font-bold">¡Gracias por responder!</h2>
              <p className="mt-2 text-slate-600">Recibimos tu respuesta. Tu opinión nos ayuda a mejorar el servicio de Automotriz R&amp;R.</p>
            </section>
          ) : (
          <section aria-labelledby="titulo-encuesta" className="flex flex-1 flex-col px-5 pb-6 pt-5 sm:px-10 sm:py-8">
            <h2 id="titulo-encuesta" className="text-[26px] font-bold leading-tight tracking-[-0.035em] sm:text-3xl">Queremos escucharte.</h2>

            {/* Pregunta: sin tarjetas innecesarias */}
            <div className="mt-4">
              <div className="flex items-center gap-2 text-[#0066B3]">
                <Headphones size={16} aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] sm:text-xs">Nuestra pregunta</span>
              </div>
              <h3 className="mt-2 text-[19px] font-semibold leading-snug sm:text-xl">¿Cómo fue tu experiencia con nuestro servicio?</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 sm:text-sm">Cuéntanos qué hicimos bien y qué consideras que podríamos mejorar.</p>
              <button
                type="button"
                onClick={() => setMostrarTranscripcionPregunta((valor) => !valor)}
                aria-expanded={mostrarTranscripcionPregunta}
                aria-controls="transcripcion-pregunta"
                className="mt-2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-[#0066B3] hover:bg-[#E6F0FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] sm:text-[13px]"
              >
                {mostrarTranscripcionPregunta ? "Ocultar transcripción" : "Ver transcripción"}
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={`transition-transform duration-300 ease-in-out ${mostrarTranscripcionPregunta ? "rotate-180" : ""}`}
                />
              </button>
              <div
                id="transcripcion-pregunta"
                className={`grid transition-all duration-300 ease-in-out ${mostrarTranscripcionPregunta ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
              >
                <div className="overflow-hidden">
                  <p className="mt-1 rounded-xl border border-[#E1EAF4] bg-[#F5F8FC] px-3 py-2.5 text-[13px] leading-relaxed text-slate-600 sm:px-4 sm:py-3 sm:text-sm">
                    {PREGUNTA}
                  </p>
                </div>
              </div>
            </div>

            {/* Visualizador horizontal compacto */}
            <div className={`mt-5 rounded-2xl border px-3 py-2.5 transition-colors sm:px-6 sm:py-3 ${grabando ? "border-red-200 bg-red-50" : reproduciendoRespuesta ? "border-emerald-200 bg-emerald-50" : "border-[#E1EAF4] bg-[#F1F6FB]"}`}>
              <VisualizadorAudio activo={ondaActiva} grabando={grabando} respuesta={reproduciendoRespuesta} />
              <div role="status" className={`flex min-h-5 items-center justify-center gap-2 text-center text-xs font-medium ${grabando ? "text-red-700" : reproduciendoRespuesta ? "text-emerald-700" : "text-slate-600"}`}>
                <span className={`size-1.5 shrink-0 rounded-full ${grabando ? "bg-red-600 animate-pulse" : reproduciendoRespuesta ? "bg-emerald-600 animate-pulse" : audioGrabado && !ocupado && !ondaActiva ? "bg-emerald-600" : "bg-[#0066B3]"}`} />
                {grabando ? "En grabación" : estado}
                {grabando && <span aria-hidden="true" className="font-semibold tabular-nums">· {formatearTiempo(segundos)}</span>}
              </div>
            </div>

            {/* Dos controles grandes, con toda su superficie interactiva */}
            <div className="mx-auto mt-5 grid w-full max-w-md grid-cols-2 gap-2 sm:mt-7 sm:gap-5">
              <button type="button" onClick={reproducirPregunta} disabled={ocupado} aria-pressed={reproduciendo} className="group flex min-w-0 cursor-pointer flex-col items-center rounded-2xl px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3">
                <span className={`relative grid size-[76px] shrink-0 place-items-center rounded-full border-2 border-[#001E50] transition-colors motion-safe:transition-transform motion-safe:group-active:scale-95 sm:size-[88px] ${reproduciendo ? "bg-[#001E50] text-white" : "bg-white text-[#001E50] group-hover:bg-[#EAF3FC]"}`}>
                  {reproduciendo && <span aria-hidden="true" className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#00B0F0] animate-ping" />}
                  {reproduciendo ? <Square size={25} fill="currentColor" aria-hidden="true" /> : <Play size={28} fill="currentColor" className="ml-1" aria-hidden="true" />}
                </span>
                <span className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Paso 01</span>
                <span className="mt-1 min-h-10 text-sm font-semibold leading-tight sm:min-h-0 sm:text-base">{reproduciendo ? "Detener pregunta" : "Escuchar pregunta"}</span>
                <span className="mt-1 text-xs leading-snug text-slate-600">{reproduciendo ? "Escuchando el mensaje" : "Reproduce nuestro mensaje"}</span>
              </button>

              <button type="button" onClick={grabando ? detenerGrabacion : iniciarGrabacion} disabled={reproduciendo || solicitando || procesando || enviando} aria-pressed={grabando} className="group flex min-w-0 cursor-pointer flex-col items-center rounded-2xl px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3">
                <span className={`relative grid size-[76px] shrink-0 place-items-center rounded-full text-white transition-colors motion-safe:transition-transform motion-safe:group-active:scale-95 sm:size-[88px] ${grabando ? "bg-[#B4233C] group-hover:bg-[#991B32]" : "bg-[#001E50] group-hover:bg-[#005A9C]"}`}>
                  {grabando && <span aria-hidden="true" className="absolute inset-1 rounded-full border-2 border-red-400 animate-ping" />}
                  {grabando ? <Square size={24} fill="currentColor" className="relative" aria-hidden="true" /> : <Mic size={30} strokeWidth={1.8} aria-hidden="true" />}
                </span>
                <span className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">Paso 02</span>
                <span className="mt-1 min-h-10 text-sm font-semibold leading-tight sm:min-h-0 sm:text-base">{grabando ? "Detener grabación" : audioGrabado ? "Volver a grabar" : "Grabar mi respuesta"}</span>
                <span className="mt-1 text-xs leading-snug text-slate-600">{grabando ? "Pulsa para finalizar" : "Cuéntanos tu experiencia"}</span>
              </button>
            </div>

            {/* Vista previa local, únicamente cuando existe una grabación */}
            {audioGrabado && (!ocupado || enviando) && (
              <div className="mt-5 rounded-2xl border border-[#DCE7F4] bg-[#F5F8FC] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 size={20} className="shrink-0 text-emerald-600" aria-hidden="true" />
                    Respuesta grabada
                  </div>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-slate-600">{formatearTiempo(segundos)}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">Escucha tu respuesta antes de enviarla. Si prefieres, puedes volver a grabarla.</p>
                <audio
                  ref={reproductor}
                  controls
                  src={audioGrabado}
                  aria-label="Escuchar respuesta grabada"
                  className="mt-4 block w-full min-w-0"
                  onPlay={() => {
                    if (reproduciendo) {
                      detenerPregunta();
                    }
                  }}
                  onPlaying={() => setReproduciendoRespuesta(true)}
                  onPause={() => setReproduciendoRespuesta(false)}
                  onEnded={() => setReproduciendoRespuesta(false)}
                  onWaiting={() => setReproduciendoRespuesta(false)}
                  onError={() => setReproduciendoRespuesta(false)}
                />
                <div className="mt-3 border-t border-[#DCE7F4] pt-3">
                  {avisoTranscripcion ? (
                    <p className="text-xs leading-relaxed text-slate-600">{avisoTranscripcion}</p>
                  ) : transcripcion ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setMostrarTranscripcionRespuesta((valor) => !valor)}
                        aria-expanded={mostrarTranscripcionRespuesta}
                        aria-controls="transcripcion-respuesta"
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-[#0066B3] hover:bg-[#E6F0FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] sm:text-[13px]"
                      >
                        {mostrarTranscripcionRespuesta ? "Ocultar transcripción" : "Ver transcripción"}
                        <ChevronDown
                          size={15}
                          aria-hidden="true"
                          className={`transition-transform duration-300 ease-in-out ${mostrarTranscripcionRespuesta ? "rotate-180" : ""}`}
                        />
                      </button>
                      <div
                        id="transcripcion-respuesta"
                        className={`grid transition-all duration-300 ease-in-out ${mostrarTranscripcionRespuesta ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                      >
                        <div className="overflow-hidden">
                          <div className="mt-2 rounded-xl border border-[#DCE7F4] bg-white p-3">
                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-700">{transcripcion}</p>
                            {mostrarTranscripcionRespuesta && (
                              <button
                                type="button"
                                onClick={copiarTranscripcion}
                                className="mt-2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#E6F0FA] px-3 text-xs font-semibold text-[#0066B3] hover:bg-[#D6E3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3]"
                              >
                                {copiado ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                                {copiado ? "Copiado" : "Copiar transcripción"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-600">No se detectó voz para transcribir la respuesta.</p>
                  )}
                </div>
                <form onSubmit={enviarRespuesta} className="mt-4 space-y-3 border-t border-[#DCE7F4] pt-4">
                  <label className="flex items-start gap-3 text-sm text-slate-700">
                    <input type="checkbox" required checked={consentimiento} disabled={enviando} onChange={(evento) => setConsentimiento(evento.target.checked)} className="mt-1 size-4 shrink-0 accent-[#0066B3]" />
                    <span>Autorizo a Automotriz R&amp;R a guardar y analizar mi grabación y su transcripción para evaluar y mejorar el servicio.</span>
                  </label>
                  <button type="submit" disabled={!consentimiento || enviando} className="min-h-11 w-full rounded-lg bg-[#0066B3] px-4 py-2 font-semibold text-white hover:bg-[#005A9C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] disabled:opacity-50">
                    {enviando ? "Enviando respuesta…" : "Enviar respuesta"}
                  </button>
                  {errorEnvio && <p role="alert" className="text-sm text-red-700">{errorEnvio}</p>}
                </form>
                <button type="button" onClick={eliminarGrabacion} disabled={ocupado} className="mx-auto mt-2 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold text-[#0066B3] hover:bg-[#E6F0FA] focus-visible:outline-2 focus-visible:outline-[#0066B3] disabled:opacity-50">
                  <RotateCcw size={15} aria-hidden="true" /> Eliminar grabación
                </button>
              </div>
            )}
            {error && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          </section>
          )}
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center sm:border-0 sm:bg-transparent sm:pb-6 sm:pt-0">
        <span className="flex items-center justify-center gap-2 text-xs font-medium"><img src="/vw_dark.png" alt="" className="size-5 object-contain" /> Grupo Automotriz R&amp;R</span>
        <p className="mt-1.5 text-[11px] text-slate-600">Experiencia de servicio · Volkswagen</p>
      </footer>
    </main>
  );
}
