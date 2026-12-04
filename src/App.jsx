import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Mic,
  Play,
  Square,
  Headphones,
  ShieldCheck,
  Clock3,
  LockKeyhole,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";

const PREGUNTA =
  "Hola, gracias por confiar en nosotros. Nos gustaría conocer tu experiencia con nuestro servicio. Cuéntanos cómo fue la atención que recibiste, qué fue lo que más te agradó y qué consideras que podríamos mejorar. Puedes expresarte con total libertad. Tu opinión es muy importante para nosotros.";

const BARRAS = [
  "h-3 [animation-delay:0ms]",
  "h-5 [animation-delay:70ms]",
  "h-8 [animation-delay:140ms]",
  "h-5 [animation-delay:210ms]",
  "h-12 [animation-delay:280ms]",
  "h-16 [animation-delay:350ms]",
  "h-10 [animation-delay:420ms]",
  "h-14 [animation-delay:490ms]",
  "h-20 [animation-delay:560ms]",
  "h-12 [animation-delay:490ms]",
  "h-16 [animation-delay:420ms]",
  "h-8 [animation-delay:350ms]",
  "h-12 [animation-delay:280ms]",
  "h-6 [animation-delay:210ms]",
  "h-9 [animation-delay:140ms]",
  "h-5 [animation-delay:70ms]",
  "h-3 [animation-delay:0ms]",
];

export default function App() {
  const [reproduciendo, setReproduciendo] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [solicitando, setSolicitando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [audioGrabado, setAudioGrabado] = useState("");
  const [error, setError] = useState("");

  const grabador = useRef(null);
  const flujoAudio = useRef(null);
  const fragmentos = useRef([]);
  const urlAudio = useRef("");
  const reproductor = useRef(null);
  const montado = useRef(false);

  const ocupado = grabando || solicitando || procesando;
  const ondaActiva = reproduciendo || grabando;

  // Contador de grabación.
  useEffect(() => {
    if (!grabando) return;

    const inicio = Date.now();

    const intervalo = setInterval(() => {
      setSegundos(Math.floor((Date.now() - inicio) / 1000));
    }, 1000);

    return () => clearInterval(intervalo);
  }, [grabando]);

  // Liberar recursos al desmontar el componente.
  useEffect(() => {
    montado.current = true;

    return () => {
      montado.current = false;

      window.speechSynthesis?.cancel();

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

  function reproducirPregunta() {
    setError("");

    if (!("speechSynthesis" in window)) {
      setError("Tu navegador no permite reproducir la pregunta.");
      return;
    }

    if (reproduciendo) {
      window.speechSynthesis.cancel();
      setReproduciendo(false);
      return;
    }

    reproductor.current?.pause();

    const voz = new SpeechSynthesisUtterance(PREGUNTA);

    voz.lang = "es-MX";
    voz.rate = 0.95;
    voz.pitch = 1;

    voz.onend = () => setReproduciendo(false);
    voz.onerror = () => setReproduciendo(false);

    setReproduciendo(true);
    window.speechSynthesis.speak(voz);
  }

  function eliminarGrabacion() {
    reproductor.current?.pause();

    if (urlAudio.current) {
      URL.revokeObjectURL(urlAudio.current);
      urlAudio.current = "";
    }

    setAudioGrabado("");
    setSegundos(0);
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

      reproductor.current?.pause();

      const flujo = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      if (!montado.current) {
        flujo.getTracks().forEach((track) => track.stop());
        return;
      }

      flujoAudio.current = flujo;

      const mediaRecorder = new MediaRecorder(flujo);

      eliminarGrabacion();

      grabador.current = mediaRecorder;
      fragmentos.current = [];

      mediaRecorder.ondataavailable = (evento) => {
        if (evento.data.size > 0) {
          fragmentos.current.push(evento.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audio = new Blob(fragmentos.current, {
          type: mediaRecorder.mimeType,
        });

        if (audio.size > 0) {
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
        setError("Ocurrió un error durante la grabación.");
      };

      mediaRecorder.start();

      setGrabando(true);
    } catch {
      flujoAudio.current?.getTracks().forEach((track) => {
        track.stop();
      });

      flujoAudio.current = null;

      setError(
        "No fue posible acceder al micrófono. Verifica los permisos de tu navegador."
      );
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

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#F0F4F1] font-sans text-[#18342D] antialiased">

      {/* Fondo decorativo */}
      <div className="pointer-events-none absolute -left-40 -top-40 size-[500px] rounded-full bg-[#B8DCCA]/40 blur-[100px]" />

      <div className="pointer-events-none absolute -bottom-40 -right-40 size-[500px] rounded-full bg-[#D3E5CB]/60 blur-[100px]" />

      {/* Encabezado */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-10 sm:py-8">
        <h2 className="text-2xl text-blue-500 font-bold tracking-tight">REY HUMILDE</h2>


      </header>

      {/* Contenedor principal */}
      <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-6 sm:py-10">

        <div className="w-full max-w-[640px] rounded-[32px] border border-white bg-white/95 px-5 py-8 shadow-[0_20px_80px_-25px_rgba(23,61,52,0.18)] sm:px-12 sm:py-10">

          {/* Etiqueta superior */}
          <div className="flex justify-center">

            <div className="flex items-center gap-2 rounded-full border border-[#DCECE2] bg-[#EFF7F1] px-3 py-2">

              <span className="size-1.5 rounded-full bg-[#529B75]" />

              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#50836B]">
                Encuesta de satisfacción
              </span>

            </div>

          </div>

          {/* Visualizador de audio */}
          <div
            aria-hidden="true"
            className="relative mx-auto my-6 grid size-48 place-items-center"
          >

            {/* Círculo exterior */}
            <div className="absolute inset-0 rounded-full bg-[#F3F8F4]" />

            {/* Círculo intermedio */}
            <div
              className={`absolute inset-3 rounded-full border transition-colors duration-500 ${grabando
                ? "border-red-200 bg-red-50"
                : "border-[#DCEAE1] bg-[#E8F2EB]"
                } ${ondaActiva ? "motion-safe:animate-pulse" : ""
                }`}
            />

            <div className="absolute inset-6 rounded-full border border-[#CFE2D5]" />

            {/* Onda de audio */}
            <div
              className={`relative flex size-32 items-center justify-center gap-[3px] rounded-full shadow-xl transition-colors duration-500 ${grabando
                ? "bg-[#B83D49] shadow-red-900/10"
                : "bg-[#163D34] shadow-emerald-950/15"
                }`}
            >

              {BARRAS.map((clases, index) => (
                <span
                  key={index}
                  className={`w-[3px] shrink-0 rounded-full transition-colors duration-300 ${clases} ${grabando
                    ? "bg-red-200"
                    : "bg-[#9ADBB5]"
                    } ${ondaActiva
                      ? "motion-safe:animate-pulse [animation-duration:800ms]"
                      : ""
                    }`}
                />
              ))}

            </div>

            {/* Elementos decorativos */}
            <span className="absolute right-1 top-10 size-2 rounded-full bg-[#9AC4AD]" />

            <span className="absolute bottom-8 left-1 size-1.5 rounded-full bg-[#B1D2BD]" />

          </div>

          {/* Estado de la encuesta */}
          <div
            aria-live="polite"
            className="mb-4 flex h-6 items-center justify-center"
          >

            {grabando ? (

              <div className="flex items-center gap-2 text-sm font-semibold text-red-600">

                <span className="size-2 rounded-full bg-red-500 motion-safe:animate-pulse" />

                Grabando · {formatearTiempo(segundos)}

              </div>

            ) : reproduciendo ? (

              <p className="text-sm font-medium text-[#50836B]">
                Reproduciendo pregunta...
              </p>

            ) : solicitando ? (

              <p className="text-sm text-[#71877C]">
                Esperando permiso del micrófono...
              </p>

            ) : procesando ? (

              <p className="text-sm text-[#71877C]">
                Preparando tu grabación...
              </p>

            ) : (

              <p className="text-xs font-medium tracking-wide text-[#91A39A]">
                {audioGrabado
                  ? "Tu respuesta está lista"
                  : "Una conversación contigo"}
              </p>

            )}

          </div>

          {/* Título */}
          <div className="text-center">

            <h1 className="text-[32px] font-semibold leading-[1.1] tracking-[-0.045em] sm:text-[44px]">

              Queremos escuchar

              <br />

              <span className="text-[#64967B]">
                tu voz.
              </span>

            </h1>

            <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-[#788981]">

              Cada experiencia es diferente. Cuéntanos cómo fue
              la tuya, con tus propias palabras.

            </p>

          </div>

          {/* Pregunta */}
          <div className="mt-8 rounded-2xl border border-[#E8EEE9] bg-[#F6F8F6] p-5">

            <div className="mb-3 flex items-center gap-2 text-[#64967B]">

              <Headphones size={17} />

              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Una pregunta para ti
              </span>

            </div>

            <h2 className="text-lg font-semibold leading-snug tracking-tight">
              ¿Cómo fue tu experiencia con nuestro servicio?
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#7B8C83]">

              Nos gustaría conocer qué hicimos bien y qué
              podríamos mejorar.

            </p>

          </div>

          {/* Botones principales */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">

            {/* Escuchar pregunta */}
            <button
              type="button"
              onClick={reproducirPregunta}
              disabled={ocupado}
              className="group flex cursor-pointer flex-col items-center rounded-2xl border border-[#DFE8E2] bg-white px-2 py-5 text-center transition-all duration-300 hover:-translate-y-1 hover:border-[#9DBEAB] hover:bg-[#F7FAF8] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4"
            >

              <div className="grid size-14 place-items-center rounded-full bg-[#EAF3ED] text-[#32664F] transition-transform duration-300 group-hover:scale-105">

                {reproduciendo ? (
                  <Square size={21} fill="currentColor" />
                ) : (
                  <Play
                    size={23}
                    fill="currentColor"
                    className="ml-0.5"
                  />
                )}

              </div>

              <span className="mt-4 text-xs font-semibold sm:text-sm">

                {reproduciendo
                  ? "Detener pregunta"
                  : "Escuchar pregunta"}

              </span>

              <span className="mt-1 text-[11px] text-[#8B9C92]">
                Paso 01
              </span>

            </button>

            {/* Grabar respuesta */}
            <button
              type="button"
              onClick={
                grabando ? detenerGrabacion : iniciarGrabacion
              }
              disabled={reproduciendo || solicitando || procesando}
              className={`group flex cursor-pointer flex-col items-center rounded-2xl px-2 py-5 text-center text-white transition-all duration-300 hover:-translate-y-1 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:px-4 ${grabando
                ? "bg-[#B83D49] shadow-lg shadow-red-900/10"
                : "bg-[#163D34] shadow-lg shadow-emerald-950/10 hover:bg-[#214D40]"
                }`}
            >

              <div className="relative grid size-14 place-items-center rounded-full bg-white/15 transition-transform duration-300 group-hover:scale-105">

                {grabando && (
                  <span className="absolute inset-0 rounded-full bg-white/20 motion-safe:animate-ping" />
                )}

                {grabando ? (
                  <Square
                    size={20}
                    fill="currentColor"
                    className="relative"
                  />
                ) : (
                  <Mic size={25} strokeWidth={1.7} />
                )}

              </div>

              <span className="mt-4 text-xs font-semibold sm:text-sm">

                {grabando
                  ? "Detener grabación"
                  : audioGrabado
                    ? "Volver a grabar"
                    : "Grabar respuesta"}

              </span>

              <span className="mt-1 text-[11px] text-white/60">

                {grabando
                  ? formatearTiempo(segundos)
                  : "Paso 02"}

              </span>

            </button>

          </div>

          {/* Audio grabado */}
          {audioGrabado && !grabando && (

            <div className="mt-5 rounded-2xl border border-[#DCECE2] bg-[#F1F8F3] p-4">

              <div className="flex items-center justify-between gap-2">

                <div className="flex items-center gap-2">

                  <CheckCircle2
                    size={19}
                    className="shrink-0 text-[#529B75]"
                  />

                  <span className="text-sm font-semibold">
                    Respuesta grabada
                  </span>

                </div>

                <span className="text-xs text-[#7B9285]">
                  {formatearTiempo(segundos)}
                </span>

              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#788981]">

                Escucha tu respuesta antes de finalizar.
                Puedes volver a grabarla si lo deseas.

              </p>

              <audio
                ref={reproductor}
                controls
                src={audioGrabado}
                className="mt-4 w-full"
              />

              <button
                type="button"
                onClick={eliminarGrabacion}
                disabled={ocupado}
                className="mx-auto mt-4 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#71877C] transition-colors hover:text-[#163D34] disabled:opacity-50"
              >

                <RotateCcw size={14} />

                Eliminar grabación

              </button>

            </div>

          )}

          {/* Errores */}
          {error && (

            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600"
            >

              {error}

            </div>

          )}

        </div>

      </section>

      {/* Pie de página */}
      <footer className="relative z-10 px-5 pb-7 pt-3 text-center">
        <p className="text-[11px] text-[#91A098]">
          © El jonna polla
        </p>

      </footer>

    </main>
  );
}