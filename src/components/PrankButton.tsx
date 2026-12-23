'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import {
  AlertTriangle, Volume2, VolumeX, Maximize2, Minimize2, Play,
  Search, Star, Keyboard, X, Repeat, Square, Shuffle, Trash2
} from 'lucide-react'
import { motion } from 'framer-motion'
import Recorder from './Recorder'
import { useRecordedSounds, REC_PREFIX } from './recordedSounds'

const BIND_KEY = 'botonera:bindings:v1'
const FAV_KEY = 'botonera:favorites:v1'
const VOL_KEY = 'botonera:volume:v1'

// ── Categorías (color por tipo de audio) ─────────────────────────
type Category = { id: string; label: string; color: string }

const CATEGORIES: Record<string, Category> = {
  frases:  { id: 'frases',  label: 'Frases',  color: '#38bdf8' }, // cyan (default)
  futbol:  { id: 'futbol',  label: 'Fútbol',  color: '#4ade80' }, // verde
  famosos: { id: 'famosos', label: 'Famosos', color: '#f472b6' }, // rosa
  memes:   { id: 'memes',   label: 'Memes',   color: '#fbbf24' }, // ámbar
  fx:      { id: 'fx',      label: 'FX',      color: '#f87171' }, // rojo
  oficina: { id: 'oficina', label: 'Oficina', color: '#a78bfa' }, // violeta
  grabado: { id: 'grabado', label: 'Grabados', color: '#c6f135' }, // lima — grabados con el mic (solo este navegador)
}

// Reglas en orden de prioridad: la primera que matchea gana. El resto cae en "frases".
const CATEGORY_RULES: { cat: string; kws: RegExp }[] = [
  { cat: 'fx',      kws: /fart|pedo|mear|burp|aplauso|latigo|antorcha|sirena|impacto|waska|paquetazo|reverb|sound-effect|gemid|troll|rizz/i },
  { cat: 'futbol',  kws: /boca|river|messi|maradona|\bgol\b|faraona|dibu|getafe/i },
  { cat: 'oficina', kws: /andrea|oscar|abel|inunda|choripan|revivan-el-server|buenas-tardes-grupo|buenos-dias-estrellitas|andas-con-frio/i },
  { cat: 'famosos', kws: /fort|ricardo|moria|capusot|pappo|jelinek|milei|oriana|junco|jovani|nadia|chabona|canosa|michael|jackson|bieber|nestor|soraya|nelson|homero|karina|aristoteles|manteca-alonso|pendejita|trambolico|ciruja/i },
  { cat: 'memes',   kws: /meme|tiktok|oh-my-god|oh-no|gogogo|omg|despacito|bgc|hell-nah|mercadopago|y2mate|nuevo-sonido/i },
]

// Overrides explícitos por nombre de archivo (para la tanda de efectos/memes).
const CATEGORY_OVERRIDES: Record<string, string> = {
  // Memes / voces
  'teletransporte-dragon-ball': 'memes', 'anime-wow': 'memes', 'daddy-chill': 'memes',
  'alerta-metal-gear': 'memes', 'resbalon-de-goofy': 'memes', 'fierro-cayendo': 'memes',
  'aughhh': 'memes', 'hey-mujer': 'memes', 'nerd': 'memes', 'okay-vamos': 'memes',
  // FX / ruidos
  'alarma-roja': 'fx', 'campana-de-box': 'fx', 'acorde': 'fx', 'risa-malvada': 'fx',
  'puerta': 'fx', 'escopeta': 'fx', 'escopeta-2': 'fx', 'fanfarria': 'fx',
  'chicos-festejando': 'fx', 'pedo-con-beso': 'fx', 'desaparecer': 'fx', 'pacman-blinky': 'fx',
  'toque-caricatura': 'fx', 'notificacion-windows': 'fx', 'ack': 'fx', 'diarrea-nuclear': 'fx',
  'eructo-con-pedo': 'fx', 'golpe': 'fx', 'boing': 'fx', 'mordida-caricatura': 'fx',
  'granada-flash': 'fx', 'ak47': 'fx', 'vaca-muu': 'fx', 'aplausos-boton': 'fx',
  'pedo-meme': 'fx', 'golpean-la-puerta': 'fx', 'suspenso': 'fx', 'risa-de-nena': 'fx',
  'pistola': 'fx', 'mordisco': 'fx', 'buzzer-error': 'fx', 'celebracion': 'fx',
  'tirar-la-cadena': 'fx', 'pajaritos': 'fx', 'laser-dancehall': 'fx', 'matasuegras': 'fx',
  'amoladora': 'fx',
  // Frases / memes / famosos (tanda extra)
  'ejjhe': 'memes', 'ah-basura': 'memes', 'zapla-wacha': 'memes',
  'respeta-las-figuras': 'famosos', 'gola-de-argentina': 'futbol',
  // Tanda 2026-08
  'eeeehh-bendita': 'famosos', 'bielsa-dale': 'futbol', 'ruido-de-mate': 'oficina',
  'cucu-cucurella': 'memes', 'spiderman-meme': 'memes', 'cerra-el-orto': 'memes',
  'mucha-ropa': 'memes', 'papoi': 'memes', 'gemidinho': 'memes',
  'jorge-suspenso': 'memes', 'la-cola-no': 'memes',
  'piuw': 'fx', 'sonido-de-grillo': 'fx', 'ronquidos': 'fx', 'dame-un-eructo': 'fx',
  'gunshot': 'fx', 'gannam-style': 'memes',
  // Tanda 2026-12 (tendencias de Argentina en MyInstants)
  'gemi-original': 'fx', 'gemi-remix': 'fx', 'gemi-kpop': 'fx', 'gemi-sonido-fuerte': 'fx',
  'vine-boom': 'fx', 'ayyy-ayyy-scream': 'fx', 'meow': 'fx', 'among-us-role-reveal': 'fx',
  'fahhhh': 'memes', 'love-meee': 'memes', 'huss-huss-phonk': 'memes', 'turbo-paja': 'memes',
  'marcha-peronista': 'memes', '5-noches-con-mi-tio-epstein': 'memes',
  'bombon-asesino-saturado': 'memes', 'boee': 'memes', 'alerta-peru': 'memes', 'anime-ahh': 'memes',
  'quintero-saturado': 'futbol', 'bokita': 'futbol', 'un-cafecito-riquito': 'oficina',
  // Tanda 2026-12 bis (páginas 9 y 10 del mismo listado)
  'disparo-unico': 'fx', 'popular-riser': 'fx', 'snore-mimimi': 'fx', 'cronica-ultimo-momento': 'fx',
  'columpio-oxidado': 'fx', 'golpe-en-la-cara': 'fx', 'correct-answer': 'fx', 'mario-coin': 'fx',
  'aaaa-grito': 'fx', 'social-credit-siren': 'fx',
  'gta-vi-ringtone': 'memes', 'patrick-rabbit': 'memes', 'slendytubbies-tinky-winky': 'memes',
  'soy-slenderman': 'memes', 'feliz-navidad': 'memes', 'auron-navidad': 'memes',
  'ay-ay-ay-ayyy': 'memes', 'doue-aura': 'memes', 'toc-toc-on-frappe': 'memes',
  'weird-route-jingle': 'memes', 'six-seven': 'memes', 'mala-fama': 'memes', 'israel-music': 'memes',
  'formidable': 'memes', 'gopgopgop': 'memes', 'verity-edit': 'memes',
  'pipa-pipa-pipa-no-no-no': 'memes', 'nnmalo': 'memes', 'para-pajaro-gogo': 'memes', 'oh-me-vengo': 'memes',
  'mira-marge-soy-brasileno': 'famosos', 'milhouse': 'famosos', 'zumbame-la-cobra': 'famosos',
  'tu-tu-tu-du-max-verstappen': 'famosos',
  'quinterooo': 'futbol', 'mbappe-dictador': 'futbol', 'el-chiqui-tapia': 'futbol',
  'hola-buen-dia-quien-me-agrego': 'oficina',
  // Pedidos 2026-12-17
  'notificacion-iphone': 'fx',
  'un-nepecito': 'memes', 'tu-quieres-ser-el-6-de-mi-7': 'memes', 'me-voy-a-hacer-una-paja': 'memes',
  'cinco-minutos-mas-tarde': 'memes', 'hablando-chino': 'memes', 'por-el-culo-no': 'memes',
  'falta-envido-y-truco': 'oficina',
  // Fragmentos de un TikTok, 2026-12-23
  'tiktok-fragmento-1': 'memes', 'tiktok-fragmento-2': 'memes', 'tiktok-fragmento-3': 'memes', 'tiktok-fragmento-4': 'memes',
  'numa-numa': 'memes', 'soy-una-pajera': 'memes',
  // Tanda 2026-12-23: empanadas
  'deliveri-de-empanadas': 'memes', 'empanadas': 'memes', 'las-empanadas': 'memes', 'quien-se-comio-todas-las-empanadas': 'memes', 'empanadas-empanadas': 'memes', '3-empanadas': 'memes', 'empanadasa-droooss': 'memes',
  // Tanda 2026-12-23: El Chavo
  'golpe-chavo': 'famosos', 'nonnnoooo': 'famosos', 'chavo-del-8': 'famosos',
  'ayudame-chavo': 'famosos', 'guapo-poderoso-don-ramon-completo': 'famosos', 'coro-triste-chavo-del-ocho-uuu': 'famosos',
  'chavo-ratero': 'famosos', 'golpe-chavo-del-8': 'famosos', 'es-que-no-me-tienen-paciencia': 'famosos',
  'chavo-del-8-pipipipipipi': 'famosos', 'otro-gato': 'famosos', 'risada-do-kiko-half-clean-version': 'famosos',
  'chavo-ya-fui': 'famosos', 'risas-del-chavo-del-8': 'famosos', 'llorido-del-chavo-del-ocho': 'famosos',
  'no-te-vayas-chavo': 'famosos', 'que-bonita-vecindad-cancion': 'famosos', 'pipipi-chavo': 'famosos',
  'chavo-ya-me-fui': 'famosos', 'ahorita-no-tengo-leche': 'famosos', 'intro-chavo-del-8': 'famosos',
  'ahorita-voy-donde-mi-mama-y-te-voy-a-acusar': 'famosos', 'oyelo-escuchalo': 'famosos', 'noo-no-te-vayas-chavo': 'famosos',
  'se-me-chispoteo-chavo': 'famosos', 'chavo-8': 'famosos', 'ta-ta-ta-ta-ta': 'famosos',
  'dona-clotilde-triste': 'famosos', 'no-te-vaias-chavo': 'famosos', 'chavo-moka-chan': 'famosos',
  'cortale-mi-chavo': 'famosos', 'golpe-chavo-del-ocho': 'famosos', 'el-chavo-del-8-golpe-1973-1980': 'famosos',
  'el-chavo-del-8-golpe-1972-1973': 'famosos', 'no-hay-nadie-chavo': 'famosos', 'musica-chavo-del-ocho': 'famosos',
  'otro-gato-britto': 'famosos', 'una-copita-don-ramon': 'famosos', 'chavo': 'famosos',
  'chavo-by-diego-andres': 'famosos', 'ron-damon': 'famosos', 'navo-nel-ono': 'famosos',
  'risas-chavo-del-ocho': 'famosos', 'kiko-envidiaba-al-chavo-y-no-tenia-nada': 'famosos', 'chavo-del-choto': 'famosos',
  'chavo-8-ahuevo': 'famosos', 'el-chavo-intro': 'famosos', 'prende-la-tele-chavo': 'famosos',
  'chavo-golpe': 'famosos', 'el-chavo': 'famosos', 'no-t3-vayaz-chavo': 'famosos',
  'chavo-del-8-povre': 'famosos', 'chavo-pongale-cero': 'famosos', 'el-chavo-del-8-golpe-1972-1973-0': 'famosos',
  'el-chavo-del-ocho-golpe-1972-1973': 'famosos', 'chavo-q-estas-haciendo-chavo': 'famosos', 'chavo-a-valer-el-semestre': 'famosos',
  'sale-vale-chavo': 'famosos', 'que-dijo-kiko-que-su-mama-chavo-habla-rapido': 'famosos', 'lo-siento-chavo': 'famosos',
  'la-cucaracha-chavo': 'famosos', 'gracias-chavo': 'famosos', 'golpe-chavo-kiko-atontado': 'famosos',
  'chavo-kills': 'famosos', 'algunas-mujeres-me-llaman-el-roro': 'famosos', 'no-se-enoje-oficina-1': 'famosos',
  'chavon-sau': 'famosos', 'chavois': 'famosos', 'mlk-chavoso': 'famosos',
  'ui-chavoso': 'famosos', 'chavon': 'famosos',
}

function categoryFor(src: string): Category {
  if (src.startsWith(REC_PREFIX)) return CATEGORIES.grabado
  const s = decodeURIComponent(src).toLowerCase()
  const base = s.replace(/^\//, '').replace(/\.(mp3|mpeg|wav|ogg)$/i, '')
  if (CATEGORY_OVERRIDES[base]) return CATEGORIES[CATEGORY_OVERRIDES[base]]
  for (const r of CATEGORY_RULES) if (r.kws.test(s)) return CATEGORIES[r.cat]
  return CATEGORIES.frases
}

export default function PrankButton() {
  const [clicked, setClicked] = useState(false)
  const [activePads, setActivePads] = useState<string[]>([])
  const [expanded, setExpanded] = useState(false)
  const [volume, setVolume] = useState(1)
  const [loop, setLoop] = useState(false)
  const [missingAudios, setMissingAudios] = useState<string[]>([])

  // UX state
  const [search, setSearch] = useState('')
  const [showFavOnly, setShowFavOnly] = useState(false)
  const [favorites, setFavorites] = useState<string[]>([])
  const [bindings, setBindings] = useState<Record<string, string>>({}) // key -> src
  const [listeningFor, setListeningFor] = useState<string | null>(null) // src awaiting a key

  const audioRefs = useRef<HTMLAudioElement[]>([])

  // Grabados con el micrófono: van primero y su clave es `rec:<id>`
  const { recorded, addRecorded, removeRecorded } = useRecordedSounds()
  const recordedBySrc = useMemo(() => Object.fromEntries(recorded.map((r) => [r.src, r])), [recorded])

  const sounds = [
    '/aaa-se-ha-detectado-un-boliviano.mp3',
    '/agarrate-los-pantalones.mp3',
    '/ahh-despacito-2.mp3',
    '/ahi-lo-tenes-al-pelotudo_TlDTm41.mp3',
    '/alto-guiso.mp3',
    '/atrapada-ayuda.mp3',
    '/ay-despacito.mp3',
    '/bgc-dramatic-music-tiktok-drama-effect-audio-tiktok-new-trend_LYggtlV.mp3',
    '/boca-boca-boca-la-faraona.mp3',
    '/buenas-tardes-grupo.mp3',
    '/buenos-dias-estrellitas.mp3',
    '/capusotto-me-da-uno-de-esos-coso.mp3',
    '/como-llueve.mp3',
    '/creeeo-que-se-equivoco.mp3',
    '/esta-chequeado.mp3',
    '/estoy-cansado-jefe.mp3',
    '/estoy-como-loquita.mp3',
    '/eu-bata-1_VwbftjF.mp3',
    '/eu-bata.mp3',
    '/fiesta-lalala-.mp3',
    '/garganta-profunda.mp3',
    '/gogogo-meme.mp3',
    '/gogogogogogo.mp3',
    '/gogogogo_E2sBNDZ.mp3',
    '/gol-messi-vs-getafe-narrat-per-puyal-full-hd-1080p-audiotrimmer.mp3',
    '/hermoso-hermoso-.mp3',
    '/homero-gimiendo.mp3',
    '/hoy-no-hay-choripan-porque-hay-lluvia-y2save.mp3',
    '/impacto-bendita.mp3',
    '/justicia-por-el-padre.mp3',
    '/le-gustaba-el-fshh-el-chupi-.mp3',
    '/Lo que hay que ver es la producción de Sandra.mp3',
    '/lo-dejo-a-tu-criterio-karina-jelinek-.mp3',
    '/mala-onda-mala-onda.mp3',
    '/michael-jackson-hee-hee.mp3',
    '/naaaa-ta-re-loco-full.mp3',
    '/no-hay-plata.mp3',
    '/oh-my-god-meme.mp3',
    '/oh-no-no-no-tik-tok-song-sound-effect.mp3',
    '/ojhemaflk-omsawt-online-audio-converter.mp3',
    '/paaraaaaa.mp3',
    '/peter-capusoto-la-comida-sanajaja-mp3cut.mp3',
    '/podes-ser-tan-pelotudo-viejo.mp3',
    '/ponele-voluntad.mp3',
    '/por-favor-necesito-pito-me-muero.mp3',
    '/prendo-el-velador-pum-cortocircuito.mp3',
    '/putooo-capusotto.mp3',
    '/que-dificil-me-la-pusiste-diablo.mp3',
    '/que-dios-le-re-bendiga-.mp3',
    '/que-es-eso-bob-esponja.mp3',
    '/que-falta-de-comprension-que-teneees-.mp3',
    '/que-miras-bobo.mp3',
    '/revivan-el-server-homero.mp3',
    '/se-lava-las-manos-.mp3',
    '/tengo-dolares-capusotto.mp3',
    '/tienen-que-cerrar-el-estadio.mp3',
    '/tlabaja-chino.mp3',
    '/tmpsbchnr37.mp3',
    '/todas-divinas-de-que-viven-oriana-junco.mp3',
    '/y2mate_1lLaYg7.mp3',
    '/y2mate_9l5QdzQ (1).mp3',
    '/y2mate_9l5QdzQ.mp3',
    '/WhatsApp-Audio-2026-03-18-at-15.11.05.mp3',
    '/ricardo-fort-miameeeeeeeeeeeeee.mp3',
    '/fort-le-grita-a-su-madre-con-subtitulos.mp3',
    '/video-pono-foto-pono.mp3',
    '/jaja-basta-chicos.mp3',
    '/MAMA-CORTASTES-TODA-LA-LOOZ.mp3',
    '/Justin-Bieber-es-de-piscis.mp3',
    '/andrea-no-te-duermas.mp3',
    '/andrea-no-te-duermas-2.mp3',
    '/ay-por-favor.mpg.mp3',
    '/no-se-inunda-mas.mp3',
    '/andrea-cafe.mp3',
    '/diosito.mp3',
    '/miradequienteburlaste.mp3',
    '/ha-ha-nelson-burla.mp3',
    '/grito-de-soraya.mp3',
    '/que-haces-besando-a-la-lisiada.mp3',
    '/aristoteles-moria.mp3',
    '/moria_uV2J33z.mp3',
    '/eldecorado-moria.mp3',
    '/que-asco-moria.mp3',
    '/nelson-callese.mp3',
    '/zi-zeñoda.mp3',
    '/pappo-porfavor.mp3',
    '/pappo-trabajohonesto.mp3',
    '/nadia-la-cachorra.mp3',
    '/lachabona-estilo.mp3',
    '/imaginate-lachabona.mp3',
    '/lachabona-atodoringtone.mp3',
    '/me-gusta-el-arte.mp3',
    '/voy-a-esperar.mp3',
    '/jovani-desayunaconhuevo.mp3',
    '/jovani-quisieraserunamosca.mp3',
    '/trambolico.mp3',
    '/y-yo-vole.mp3',
    '/pendejita-de22.mp3',
    '/10milguarani.mp3',
    '/megarrodemipelo.mp3',
    '/faaah.mp3',
    '/lalocumbia-enserio.mp3',
    '/pagalaprata.mp3',
    '/nunca.mp3',
    '/ciruja.mp3',
    '/puto-feo-asi.mp3',
    '/tarao-e.mp3',
    '/quevasatirar.mp3',
    '/nico.mp3',
    '/nico2.mp3',
    '/manteca-alonso.mp3',
    '/perfect-fart.mp3',
    '/despierta-ya-mujer-gsony.mp3',
    '/gemid-troll.mp3',
    '/bartolito-troll.mp3',
    '/van-a-sortear-el-chancho_1wwbxDg.mp3',
    '/oh-my-god-bro-oh-hell-nah-man.mp3',
    '/mercadopago-transferencia-ok.mp3',
    '/y2mate_7GF5HwI (1).mp3',
    '/que-rica-cola.mp3',
    '/lo-siento-wilson.mp3',
    '/rizz-sound-effect.mp3',
    '/boliviano.mp3',
    '/paraguayo.mp3',
    '/peruano.mp3',
    '/transexual.mp3',
    '/a-mi.mp3',
    '/que-lindo-vestidito-que-tenes.mp3',
    '/que-miseria.mp3',
    '/tres-empanadas.mp3',
    '/mire.mp3',
    '/soy-mama-canosa.mp3',
    '/toma-pa-vo.mp3',
    '/amoo-milei.mp3',
    '/toda-todaaa.mp3',
    '/anda-a-laburar.mp3',
    '/omg-bruh-oh-hell-nah.mp3',
    '/a-lo-que-yo-vine.mp3',
    '/leche-mucha-leche.mp3',
    '/diego-maradona-eeehhhh.mp3',
    '/antorcha.mp3',
    '/concha-de-tu-madre-no-soy-yo.mp3',
    '/michael_aaow.mp3',
    '/heeheeee.mp3',
    '/michael-jackson-auw.mp3',
    '/oooooohhhh.mp3',
    '/lo-comiste-vos.mp3',
    '/lo-comiste-vos-gordo.mp3',
    '/hay-morrones.mp3',
    '/aplausos.mp3',
    '/ay-miguel.mp3',
    '/latigo.mp3',
    '/nestor-comeme-bien-los-huevos.mp3',
    '/la-chabona-cachorra-de-leche.mp3',
    '/pedo.mp3',
    '/mear-sound.mp3',
    '/andas-con-frio-oscar.mp3',
    '/gracias-conchuda.mp3',
    '/te-la-reconstruyo.mp3',
    '/paquetazo.mp3',
    '/waska-en-la-cara.mp3',
    '/waska-en-la-cara-2.mp3',
    '/burp-fart.mp3',
    '/long-brain-fart.mp3',
    '/dry-fart.mp3',
    '/fart-with-reverb.mp3',
    '/gano-boca.mp3',
    '/gano-river.mp3',
    '/gallinas-de-rodrigo.mp3',
    '/quiero-drogarme.mp3',
    // Efectos y memes (tanda 2026)
    '/alarma-roja.mp3',
    '/campana-de-box.mp3',
    '/acorde.mp3',
    '/risa-malvada.mp3',
    '/puerta.mp3',
    '/escopeta-2.mp3',
    '/escopeta.mp3',
    '/fanfarria.mp3',
    '/chicos-festejando.mp3',
    '/pedo-con-beso.mp3',
    '/teletransporte-dragon-ball.mp3',
    '/desaparecer.mp3',
    '/pacman-blinky.mp3',
    '/toque-caricatura.mp3',
    '/notificacion-windows.mp3',
    '/anime-wow.mp3',
    '/ack.mp3',
    '/daddy-chill.mp3',
    '/diarrea-nuclear.mp3',
    '/eructo-con-pedo.mp3',
    '/alerta-metal-gear.mp3',
    '/golpe.mp3',
    '/boing.mp3',
    '/mordida-caricatura.mp3',
    '/granada-flash.mp3',
    '/ak47.mp3',
    '/vaca-muu.mp3',
    '/aplausos-boton.mp3',
    '/pedo-meme.mp3',
    '/resbalon-de-goofy.mp3',
    '/golpean-la-puerta.mp3',
    '/fierro-cayendo.mp3',
    '/suspenso.mp3',
    '/risa-de-nena.mp3',
    '/pistola.mp3',
    '/aughhh.mp3',
    '/mordisco.mp3',
    '/buzzer-error.mp3',
    '/celebracion.mp3',
    '/hey-mujer.mp3',
    '/nerd.mp3',
    '/tirar-la-cadena.mp3',
    '/okay-vamos.mp3',
    '/pajaritos.mp3',
    '/laser-dancehall.mp3',
    '/matasuegras.mp3',
    '/amoladora.mp3',
    '/ejjhe.mp3',
    '/ah-basura.mp3',
    '/respeta-las-figuras.mp3',
    '/gola-de-argentina.mp3',
    '/zapla-wacha.mp3',
    // Tanda 2026-08
    '/eeeehh-bendita.mp3',
    '/cucu-cucurella.mp3',
    '/spiderman-meme.mp3',
    '/piuw.mp3',
    '/estoy-afuera.mp3',
    '/cerra-el-orto.mp3',
    '/mucha-ropa.mp3',
    '/papoi.mp3',
    '/sonido-de-grillo.mp3',
    '/hasta-la-proxima.mp3',
    '/gemidinho.mp3',
    '/dios-mio-salvame.mp3',
    '/bielsa-dale.mp3',
    '/ruido-de-mate.mp3',
    '/hola-sofi.mp3',
    '/ronquidos.mp3',
    '/dame-un-eructo.mp3',
    '/dejen-dormir.mp3',
    '/jorge-suspenso.mp3',
    '/la-cola-no.mp3',
    '/morning.mp3',
    '/no-te-hagas-la-pa.mp3',
    '/pefeeto-pefeeto.mp3',
    '/lo-tamo-llamando-del-macdonald.mp3',
    '/ckiel-aca-te-habla-dilolo.mp3',
    '/tobias-aca-te-habla-dilolo.mp3',
    '/safirus.mp3',
    '/jason-sound-effect.mp3',
    '/pobre-mi-gatito.mp3',
    '/gunshot.mp3',
    '/a-muerte-con-los-jubilados.mp3',
    '/gannam-style.mp3',
    '/mandaselo-a-tu-compa.mp3',
    '/homero-gimiendo-2.mp3',
    '/senora-su-hijo-esta-viendo-nopor.mp3',
    '/pefeto-caballero.mp3',
    '/gemi-original.mp3',
    '/fahhhh.mp3',
    '/gemi-remix.mp3',
    '/love-meee.mp3',
    '/que-olor-a-puto.mp3',
    '/un-cafecito-riquito.mp3',
    '/huss-huss-phonk.mp3',
    '/vine-boom.mp3',
    '/quintero-saturado.mp3',
    '/turbo-paja.mp3',
    '/ayyy-ayyy-scream.mp3',
    '/marcha-peronista.mp3',
    '/tu-madre-tiene-una.mp3',
    '/5-noches-con-mi-tio-epstein.mp3',
    '/bombon-asesino-saturado.mp3',
    '/boee.mp3',
    '/gemi-kpop.mp3',
    '/que-es-el-aura.mp3',
    '/sakadung-gemid.mp3',
    '/meow.mp3',
    '/among-us-role-reveal.mp3',
    '/dexter-meme.mp3',
    '/bokita.mp3',
    '/alerta-peru.mp3',
    '/anime-ahh.mp3',
    '/gemi-sonido-fuerte.mp3',
    '/gta-vi-ringtone.mp3',
    '/disparo-unico.mp3',
    '/chupame-la-corneta.mp3',
    '/toelmundo.mp3',
    '/patrick-rabbit.mp3',
    '/galaxy-meme.mp3',
    '/slendytubbies-tinky-winky.mp3',
    '/mira-marge-soy-brasileno.mp3',
    '/soy-slenderman.mp3',
    '/pop-sound-effect.mp3',
    '/reza-malena.mp3',
    '/feliz-navidad.mp3',
    '/auron-navidad.mp3',
    '/popular-riser.mp3',
    '/ay-ay-ay-ayyy.mp3',
    '/doue-aura.mp3',
    '/ay-mi-gatito-homero.mp3',
    '/milhouse.mp3',
    '/toc-toc-on-frappe.mp3',
    '/quinterooo.mp3',
    '/lo-suponia.mp3',
    '/snore-mimimi.mp3',
    '/mbappe-dictador.mp3',
    '/weird-route-jingle.mp3',
    '/cronica-ultimo-momento.mp3',
    '/six-seven.mp3',
    '/columpio-oxidado.mp3',
    '/si-meme-spiderman.mp3',
    '/hola-buen-dia-quien-me-agrego.mp3',
    '/cambio-de-eso-tu-cul0-sera-para-mi.mp3',
    '/mala-fama.mp3',
    '/zumbame-la-cobra.mp3',
    '/homero-saturado.mp3',
    '/israel-music.mp3',
    '/andate-fernando-sepi.mp3',
    '/jesico-anda-a-laburar.mp3',
    '/tu-tu-tu-du-max-verstappen.mp3',
    '/formidable.mp3',
    '/golpe-en-la-cara.mp3',
    '/correct-answer.mp3',
    '/gopgopgop.mp3',
    '/verity-edit.mp3',
    '/pipa-pipa-pipa-no-no-no.mp3',
    '/mario-coin.mp3',
    '/aaaa-grito.mp3',
    '/cabreate.mp3',
    '/nnmalo.mp3',
    '/adentro-de-la-conchita.mp3',
    '/para-pajaro-gogo.mp3',
    '/oh-me-vengo.mp3',
    '/imprevisto.mp3',
    '/social-credit-siren.mp3',
    '/rojo.mp3',
    '/el-chiqui-tapia.mp3',
    // Pedidos 2026-12-17
    '/un-nepecito.mp3',
    '/tu-quieres-ser-el-6-de-mi-7.mp3',
    '/estaba-paralizado-con-mucho-miedo.mp3',
    '/falta-envido-y-truco.mp3',
    '/me-voy-a-hacer-una-paja.mp3',
    '/notificacion-iphone.mp3',
    '/cinco-minutos-mas-tarde.mp3',
    '/hablando-chino.mp3',
    '/por-el-culo-no.mp3',
    // Fragmentos de un TikTok, 2026-12-23 (nombres provisorios)
    '/tiktok-fragmento-1.mp3',
    '/tiktok-fragmento-2.mp3',
    '/tiktok-fragmento-3.mp3',
    '/tiktok-fragmento-4.mp3',
    '/numa-numa.mp3',
    '/soy-una-pajera.mp3',
    // Tanda 2026-12-23: búsqueda "empanadas" en MyInstants
    '/deliveri-de-empanadas.mp3',
    '/empanadas.mp3',
    '/las-empanadas.mp3',
    '/quien-se-comio-todas-las-empanadas.mp3',
    '/empanadas-empanadas.mp3',
    '/3-empanadas.mp3',
    '/empanadasa-droooss.mp3',
    // Tanda 2026-12-23: búsqueda "chavo" en MyInstants
    '/golpe-chavo.mp3',
    '/nonnnoooo.mp3',
    '/chavo-del-8.mp3',
    '/ayudame-chavo.mp3',
    '/guapo-poderoso-don-ramon-completo.mp3',
    '/coro-triste-chavo-del-ocho-uuu.mp3',
    '/chavo-ratero.mp3',
    '/golpe-chavo-del-8.mp3',
    '/es-que-no-me-tienen-paciencia.mp3',
    '/chavo-del-8-pipipipipipi.mp3',
    '/otro-gato.mp3',
    '/risada-do-kiko-half-clean-version.mp3',
    '/chavo-ya-fui.mp3',
    '/risas-del-chavo-del-8.mp3',
    '/llorido-del-chavo-del-ocho.mp3',
    '/no-te-vayas-chavo.mp3',
    '/que-bonita-vecindad-cancion.mp3',
    '/pipipi-chavo.mp3',
    '/chavo-ya-me-fui.mp3',
    '/ahorita-no-tengo-leche.mp3',
    '/intro-chavo-del-8.mp3',
    '/ahorita-voy-donde-mi-mama-y-te-voy-a-acusar.mp3',
    '/oyelo-escuchalo.mp3',
    '/noo-no-te-vayas-chavo.mp3',
    '/se-me-chispoteo-chavo.mp3',
    '/chavo-8.mp3',
    '/ta-ta-ta-ta-ta.mp3',
    '/dona-clotilde-triste.mp3',
    '/no-te-vaias-chavo.mp3',
    '/chavo-moka-chan.mp3',
    '/cortale-mi-chavo.mp3',
    '/golpe-chavo-del-ocho.mp3',
    '/el-chavo-del-8-golpe-1973-1980.mp3',
    '/el-chavo-del-8-golpe-1972-1973.mp3',
    '/no-hay-nadie-chavo.mp3',
    '/musica-chavo-del-ocho.mp3',
    '/otro-gato-britto.mp3',
    '/una-copita-don-ramon.mp3',
    '/chavo.mp3',
    '/chavo-by-diego-andres.mp3',
    '/ron-damon.mp3',
    '/navo-nel-ono.mp3',
    '/risas-chavo-del-ocho.mp3',
    '/kiko-envidiaba-al-chavo-y-no-tenia-nada.mp3',
    '/chavo-del-choto.mp3',
    '/chavo-8-ahuevo.mp3',
    '/el-chavo-intro.mp3',
    '/prende-la-tele-chavo.mp3',
    '/chavo-golpe.mp3',
    '/el-chavo.mp3',
    '/no-t3-vayaz-chavo.mp3',
    '/chavo-del-8-povre.mp3',
    '/chavo-pongale-cero.mp3',
    '/el-chavo-del-8-golpe-1972-1973-0.mp3',
    '/el-chavo-del-ocho-golpe-1972-1973.mp3',
    '/chavo-q-estas-haciendo-chavo.mp3',
    '/chavo-a-valer-el-semestre.mp3',
    '/sale-vale-chavo.mp3',
    '/que-dijo-kiko-que-su-mama-chavo-habla-rapido.mp3',
    '/lo-siento-chavo.mp3',
    '/la-cucaracha-chavo.mp3',
    '/gracias-chavo.mp3',
    '/golpe-chavo-kiko-atontado.mp3',
    '/chavo-kills.mp3',
    '/algunas-mujeres-me-llaman-el-roro.mp3',
    '/no-se-enoje-oficina-1.mp3',
    '/chavon-sau.mp3',
    '/chavois.mp3',
    '/mlk-chavoso.mp3',
    '/ui-chavoso.mp3',
    '/chavon.mp3',
  ]
  const allSounds = useMemo(() => [...recorded.map((r) => r.src), ...sounds], [recorded]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Persistencia ───────────────────────────────────────────────
  useEffect(() => {
    try {
      const b = localStorage.getItem(BIND_KEY)
      if (b) setBindings(JSON.parse(b))
      const f = localStorage.getItem(FAV_KEY)
      if (f) setFavorites(JSON.parse(f))
      const v = localStorage.getItem(VOL_KEY)
      if (v !== null) setVolume(Number(v))
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    try { localStorage.setItem(BIND_KEY, JSON.stringify(bindings)) } catch {}
  }, [bindings])
  useEffect(() => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)) } catch {}
  }, [favorites])
  useEffect(() => {
    try { localStorage.setItem(VOL_KEY, String(volume)) } catch {}
  }, [volume])

  // ── Detectar audios faltantes ──────────────────────────────────
  useEffect(() => {
    const checkAudios = async () => {
      const results = await Promise.all(
        sounds.map(async (s) => {
          try {
            const res = await fetch(encodeURI(s), { method: 'HEAD' })
            return res.ok ? null : s
          } catch {
            return s
          }
        })
      )
      setMissingAudios(results.filter(Boolean) as string[])
    }
    checkAudios()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Helpers ────────────────────────────────────────────────────
  const getLabel = (s: string) => {
    if (recordedBySrc[s]) return recordedBySrc[s].name
    const base = decodeURIComponent(s)
      .replace(/^\//, '')
      .replace(/\.(mp3|mpeg|wav|ogg)$/i, '')
    const pretty = base
      .replace(/_[A-Za-z0-9]{6,}$/g, '')        // colas hash tipo _TlDTm41
      .replace(/^y2mate[_\s-]*/i, '')
      .replace(/\b(audiotrimmer|mp3cut|online audio converter|y2save|full hd 1080p)\b/gi, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
    // si el limpiado agresivo dejó algo vacío, usamos el nombre crudo legible
    const out = pretty || base.replace(/[_-]+/g, ' ').trim()
    return out.replace(/^\w/, (c) => c.toUpperCase()) || 'Audio'
  }

  const prettyKey = (k: string) =>
    k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k

  // src -> tecla asignada (para mostrar en el pad)
  const keyForSound = useMemo(() => {
    const m: Record<string, string> = {}
    for (const [k, s] of Object.entries(bindings)) m[s] = k
    return m
  }, [bindings])

  const validSounds = allSounds.filter((s) => !missingAudios.includes(s))

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allSounds.filter((s) => {
      if (showFavOnly && !favorites.includes(s)) return false
      if (!q) return true
      return getLabel(s).toLowerCase().includes(q)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, showFavOnly, favorites, missingAudios, allSounds])

  // ── Audio ──────────────────────────────────────────────────────
  const playSound = (src: string) => {
    try {
      const audio = new Audio(recordedBySrc[src]?.url ?? encodeURI(src))
      audio.volume = volume
      audio.loop = loop

      setActivePads((prev) => [...prev, src])
      audioRefs.current.push(audio)

      audio.onended = () => {
        setActivePads((prev) => prev.filter((p) => p !== src))
        audioRefs.current = audioRefs.current.filter((a) => a !== audio)
      }

      audio.play().catch(() => {
        // si el navegador bloquea la reproducción, no dejar el pad encendido
        setActivePads((prev) => prev.filter((p) => p !== src))
        audioRefs.current = audioRefs.current.filter((a) => a !== audio)
      })
    } catch (err) {
      console.error(err)
    }
  }

  const stopAll = () => {
    audioRefs.current.forEach((a) => {
      a.pause()
      a.currentTime = 0
    })
    audioRefs.current = []
    setActivePads([])
  }

  const handlePrank = () => {
    setClicked(true)
    const pool = validSounds.length ? validSounds : allSounds
    const random = pool[Math.floor(Math.random() * pool.length)]
    playSound(random)
    setTimeout(() => setClicked(false), 500)
  }

  // ── Favoritos / Teclas ─────────────────────────────────────────
  const toggleFav = (src: string) =>
    setFavorites((prev) =>
      prev.includes(src) ? prev.filter((p) => p !== src) : [...prev, src]
    )

  const bindKey = (rawKey: string, src: string) => {
    const key = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey
    setBindings((prev) => {
      const next: Record<string, string> = {}
      // una tecla por sonido y un sonido por tecla
      for (const [k, s] of Object.entries(prev)) {
        if (k === key) continue   // libera la tecla de su sonido anterior
        if (s === src) continue   // libera el sonido de su tecla anterior
        next[k] = s
      }
      next[key] = src
      return next
    })
  }

  const clearBinding = (src: string) =>
    setBindings((prev) => {
      const next: Record<string, string> = {}
      for (const [k, s] of Object.entries(prev)) if (s !== src) next[k] = s
      return next
    })

  // ── Teclado global ─────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target) {
        const tag = target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return
      }

      // Modo "esperando tecla" para asignar un pad
      if (listeningFor) {
        e.preventDefault()
        if (e.key === 'Escape') { setListeningFor(null); return }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          clearBinding(listeningFor)
          setListeningFor(null)
          return
        }
        bindKey(e.key, listeningFor)
        setListeningFor(null)
        return
      }

      // Atajos globales
      if (e.key === 'Escape') { stopAll(); return }

      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const src = bindings[key]
      if (src && !missingAudios.includes(src)) {
        e.preventDefault()
        playSound(src)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bindings, listeningFor, volume, loop, missingAudios, recordedBySrc])

  // ── UI ─────────────────────────────────────────────────────────
  return (
    <div className={`glass-card !bg-white/5 border-red-500/20 p-5 md:p-8 rounded-2xl relative overflow-hidden ${expanded ? 'min-h-screen' : 'min-h-[600px]'}`}>
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500/40 to-transparent" />

      {/* HEADER */}
      <div className="flex flex-wrap gap-4 justify-between items-center mb-6">
        <div className="flex flex-col">
          <div className="flex items-center gap-2 text-red-500 font-black text-xs uppercase tracking-[0.3em] mb-1">
            <AlertTriangle size={16} className="animate-pulse" />
            <span>Botonera MPC</span>
          </div>
          <p className="text-zinc-500 text-[11px] font-mono">
            Disparador de audios — asigná teclas y reproducí al toque
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrank}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 rounded-xl text-[11px] font-black tracking-widest transition-all active:scale-95"
            title="Reproducir un audio al azar"
          >
            <Shuffle size={14} /> RANDOM
          </button>
          <button
            onClick={stopAll}
            className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl text-[11px] font-black tracking-widest transition-all active:scale-95"
            title="Detener todo (Esc)"
          >
            <Square size={13} fill="currentColor" /> STOP
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-zinc-400 transition-all active:scale-95"
            title={expanded ? 'Contraer' : 'Expandir'}
          >
            {expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>

      {/* TOOLBAR */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        {/* Buscador */}
        <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-xl border border-white/10 flex-grow min-w-[200px] max-w-md focus-within:border-red-500/40 transition-colors">
          <Search size={15} className="text-zinc-500 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar audio…"
            className="bg-transparent outline-none text-sm text-zinc-200 placeholder:text-zinc-600 w-full"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-zinc-500 hover:text-zinc-300">
              <X size={14} />
            </button>
          )}
        </div>

        {/* Favoritos */}
        <button
          onClick={() => setShowFavOnly((v) => !v)}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold uppercase tracking-widest transition-all ${
            showFavOnly
              ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
              : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Star size={14} fill={showFavOnly ? 'currentColor' : 'none'} />
          {favorites.length > 0 ? `Favoritos (${favorites.length})` : 'Favoritos'}
        </button>

        {/* Volumen */}
        <div className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-xl border border-white/10 min-w-[160px]">
          <button onClick={() => setVolume(volume > 0 ? 0 : 1)} className="text-zinc-400 hover:text-white shrink-0">
            {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-red-500"
          />
          <span className="text-[10px] font-mono text-zinc-500 w-8 text-right shrink-0">{Math.round(volume * 100)}%</span>
        </div>

        {/* Loop */}
        <button
          onClick={() => setLoop(!loop)}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-bold uppercase tracking-widest transition-all ${
            loop
              ? 'bg-red-500/15 border-red-500/40 text-red-300'
              : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
          title="Repetir el audio en bucle"
        >
          <Repeat size={14} /> Loop
        </button>

        {/* Grabar con el micrófono */}
        <Recorder onSave={addRecorded} />
      </div>

      {/* META LÍNEA */}
      <div className="flex items-center justify-between mb-4 text-[10px] font-mono">
        <div className="flex items-center gap-2 text-zinc-500">
          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/5">
            {filtered.length} / {allSounds.length} audios
          </span>
          {Object.keys(bindings).length > 0 && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20 text-cyan-300">
              {Object.keys(bindings).length} {Object.keys(bindings).length === 1 ? 'tecla asignada' : 'teclas asignadas'}
            </span>
          )}
          {missingAudios.length > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400">
              ⚠ {missingAudios.length} offline
            </span>
          )}
        </div>
        <span className="text-zinc-600 hidden sm:flex items-center gap-1.5">
          <Keyboard size={12} /> tocá el ⌨ de un pad y apretá una tecla para asignarla
        </span>
      </div>

      {/* LEYENDA DE CATEGORÍAS */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-4">
        {Object.values(CATEGORIES).map((c) => (
          <span key={c.id} className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500">
            <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
            {c.label}
          </span>
        ))}
      </div>

      {/* GRID DE PADS */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 overflow-y-auto pr-2 custom-scrollbar pb-6 ${expanded ? 'max-h-[calc(100vh-280px)]' : 'max-h-[520px]'}`}>
        {filtered.map((s) => {
          const isActive = activePads.includes(s)
          const isMissing = missingAudios.includes(s)
          const isFav = favorites.includes(s)
          const boundKey = keyForSound[s]
          const isListening = listeningFor === s
          const cat = categoryFor(s)

          return (
            <div
              key={s}
              style={!isMissing ? { borderColor: isActive ? cat.color : undefined } : undefined}
              className={`group relative rounded-xl border transition-all duration-200 overflow-hidden ${
                isMissing
                  ? 'bg-zinc-900/40 border-transparent opacity-25'
                  : isListening
                    ? 'bg-cyan-500/15 border-cyan-400/60 ring-2 ring-cyan-400/40'
                    : isActive
                      ? 'bg-white/[0.07] shadow-inner'
                      : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/25 shadow-lg hover:-translate-y-0.5'
              }`}
            >
              {/* Franja de color (categoría) */}
              {!isMissing && (
                <div
                  className="absolute top-0 left-0 h-1 w-full z-10"
                  style={{ background: cat.color, opacity: isActive ? 1 : 0.85 }}
                />
              )}

              {/* Glow inferior (categoría) — visible al hover y fijo al reproducir */}
              {!isMissing && (
                <div
                  aria-hidden
                  className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${
                    isActive ? 'opacity-25' : 'opacity-0 group-hover:opacity-20'
                  }`}
                  style={{ background: `radial-gradient(120% 55% at 50% 125%, ${cat.color}, transparent 70%)` }}
                />
              )}

              {/* Botón principal: reproducir */}
              <button
                onClick={() => !isMissing && playSound(s)}
                disabled={isMissing}
                className="relative z-10 w-full h-full min-h-[96px] flex flex-col items-center justify-center gap-2 px-2 pt-6 pb-4 disabled:cursor-not-allowed"
                title={`${getLabel(s)} · ${cat.label}`}
              >
                <Play
                  size={18}
                  className={`transition-all ${isActive ? 'scale-125' : 'opacity-60 group-hover:opacity-100'}`}
                  style={{ color: cat.color }}
                  fill={isActive ? 'currentColor' : 'none'}
                />
                <span className={`text-[10px] leading-tight font-medium text-center line-clamp-2 ${
                  isActive ? 'text-zinc-100' : 'text-zinc-400 group-hover:text-zinc-200'
                }`}>
                  {getLabel(s)}
                </span>
              </button>

              {/* LED de categoría */}
              {!isMissing && (
                <span
                  aria-hidden
                  className="absolute bottom-1.5 left-1.5 z-10 w-1.5 h-1.5 rounded-full transition-all"
                  style={{
                    background: cat.color,
                    boxShadow: isActive ? `0 0 8px ${cat.color}` : 'none',
                    opacity: isActive ? 1 : 0.55,
                  }}
                />
              )}

              {isListening && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-cyan-950/85 backdrop-blur-sm text-center px-2">
                  <Keyboard size={20} className="text-cyan-300 mb-1 animate-pulse" />
                  <span className="text-[10px] text-cyan-200 font-bold leading-tight">Apretá una tecla</span>
                  <span className="text-[8px] text-cyan-400/70 mt-1">Esc cancela · Supr borra</span>
                </div>
              )}

              {!isMissing && (
                <>
                  {/* Favorito */}
                  <button
                    onClick={() => toggleFav(s)}
                    className={`absolute top-1.5 left-1.5 z-20 p-1 rounded-md transition-all ${
                      isFav
                        ? 'text-amber-400'
                        : 'text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-amber-400'
                    }`}
                    title={isFav ? 'Quitar de favoritos' : 'Marcar como favorito'}
                  >
                    <Star size={13} fill={isFav ? 'currentColor' : 'none'} />
                  </button>

                  {/* Asignar / mostrar tecla */}
                  <button
                    onClick={() => setListeningFor(isListening ? null : s)}
                    className="absolute top-1.5 right-1.5 z-20 min-w-[20px] h-5 px-1 rounded-md text-[10px] font-bold flex items-center justify-center transition-all border"
                    style={
                      boundKey
                        ? { color: cat.color, borderColor: cat.color, background: `${cat.color}22` }
                        : { borderColor: 'transparent' }
                    }
                    title={boundKey ? `Tecla: ${prettyKey(boundKey)} (click para cambiar)` : 'Asignar tecla'}
                  >
                    <span className={boundKey ? '' : 'text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-cyan-300'}>
                      {boundKey ? prettyKey(boundKey) : <Keyboard size={12} />}
                    </span>
                  </button>

                  {/* Borrar grabado */}
                  {recordedBySrc[s] && (
                    <button
                      onClick={() => { clearBinding(s); setFavorites((prev) => prev.filter((p) => p !== s)); removeRecorded(recordedBySrc[s].id) }}
                      className="absolute bottom-1.5 right-1.5 z-20 p-1 rounded-md text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all"
                      title="Borrar esta grabación"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </>
              )}
            </div>
          )
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center text-zinc-500 text-sm">
            No hay audios que coincidan con “{search}”.
          </div>
        )}
      </div>

      {clicked && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.05 }}
          className="absolute inset-0 bg-red-500 pointer-events-none z-50"
        />
      )}
    </div>
  )
}
