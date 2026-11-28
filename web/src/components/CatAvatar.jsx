import React, { useId } from 'react'
import { FUR_MAP, normalizeAvatar } from '../utils/catAvatar.js'

const INK = '#191514'
const SCLERA = '#fbf8f0'
const BAG = '#5c4a52'
const CAVITY = '#5c1420'

/* Back layer for wrap-around hats (In-Bread Toast & Cone of Shame) */
function CatHatBack({ hat }) {
  if (hat === 'toast') {
    return (
      <g>
        <path
          d="M15 26 C11 11 27 3 58 3 C89 3 105 11 101 26 L102 85 C102 89 97 92 89 92 L27 92 C19 92 14 89 14 85 Z"
          fill="#b87434"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M21 28 C19 16 31 9 58 9 C85 9 97 16 95 28 L96 81 C96 85 92 87 86 87 L30 87 C24 87 20 85 20 81 Z"
          fill="#ead19d"
          stroke="#8c5420"
          strokeWidth="1.6"
        />
        <circle cx="28" cy="23" r="1.8" fill="#cca666" />
        <circle cx="88" cy="24" r="2.1" fill="#cca666" />
        <circle cx="87" cy="75" r="1.7" fill="#cca666" />
        <circle cx="28" cy="77" r="1.6" fill="#cca666" />
      </g>
    )
  }
  if (hat === 'cone') {
    return (
      <g>
        <path
          d="M4 24 C20 6 96 6 112 24 L91 81 C74 87 42 87 25 81 Z"
          fill="rgba(204, 224, 238, 0.48)"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M9 28 C30 15 86 15 107 28"
          fill="none"
          stroke="rgba(255, 255, 255, 0.58)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M18 36 L29 73 M98 36 L87 73" stroke="rgba(25,21,20,0.28)" strokeWidth="1.4" strokeDasharray="3.5 3.5" />
        <circle cx="22" cy="54" r="1.1" fill={INK} opacity="0.32" />
        <circle cx="94" cy="54" r="1.1" fill={INK} opacity="0.32" />
      </g>
    )
  }
  return null
}

function CatFurDetails({ furId, fur }) {
  if (furId === 'potato') {
    return (
      <g>
        <ellipse cx="33" cy="36" rx="5.5" ry="3.3" fill={fur.shade} opacity="0.55" />
        <ellipse cx="81" cy="64" rx="7" ry="4.2" fill={fur.shade} opacity="0.5" />
        <circle cx="67" cy="32" r="2.5" fill={fur.stripe} opacity="0.48" />
        <circle cx="28" cy="68" r="2.2" fill={fur.stripe} opacity="0.45" />
        <circle cx="83" cy="39" r="1.8" fill={fur.stripe} opacity="0.5" />
        {/* Oatmeal spud stipples */}
        <circle cx="38" cy="74" r="1.1" fill={INK} opacity="0.36" />
        <circle cx="43" cy="77" r="0.9" fill={INK} opacity="0.32" />
        <circle cx="74" cy="75" r="1.1" fill={INK} opacity="0.36" />
        <circle cx="52" cy="31" r="1" fill={INK} opacity="0.32" />
      </g>
    )
  }
  if (furId === 'sphynx') {
    return (
      <g fill="none" stroke={fur.stripe} strokeWidth="1.5" strokeLinecap="round" opacity="0.72">
        <path d="M44 31 Q57 35 71 31" />
        <path d="M48 35.5 Q57 38.5 67 35.5" />
        <path d="M24 63 Q31 67 36 64" />
        <path d="M25 68 Q30 71 34 69" />
        <path d="M90 63 Q83 67 78 64" />
        <path d="M89 68 Q84 71 80 69" />
        <path d="M42 75 Q57 80 73 75" />
        <path d="M47 79 Q57 82 68 79" />
      </g>
    )
  }
  return null
}

function CatPattern({ pattern, fur }) {
  if (pattern === 'tabby') {
    return (
      <g fill="none" stroke={fur.stripe} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.88">
        <path d="M49 28 L53 36 L57.5 29 L62 36 L66 28" />
        <path d="M22 52 Q29 50 33 52" />
        <path d="M21 58 Q28 57 32 59" />
        <path d="M92 52 Q85 50 81 52" />
        <path d="M93 58 Q86 57 82 59" />
        <path d="M23 73 Q29 72 33 74" />
        <path d="M91 73 Q85 72 81 74" />
      </g>
    )
  }
  if (pattern === 'tuxedo') {
    return (
      <g>
        <path d="M36 86 C37 68 45 60 57.5 60 C70 60 78 68 79 86 Z" fill="#f5efe2" />
        <ellipse cx="57.5" cy="63" rx="14" ry="7.5" fill="#f5efe2" />
      </g>
    )
  }
  if (pattern === 'calico') {
    return (
      <g>
        <path d="M22 25 C34 23 45 30 43 42 C40 50 26 49 20 41 Z" fill="#d67a3e" />
        <path d="M74 23 C86 23 95 34 91 47 C86 51 74 47 72 38 Z" fill="#382e29" />
        <ellipse cx="82" cy="76" rx="11" ry="8" fill="#d67a3e" />
        <circle cx="30" cy="75" r="5.5" fill="#382e29" opacity="0.92" />
      </g>
    )
  }
  if (pattern === 'siamese') {
    return (
      <g opacity="0.86">
        <path d="M22 18 L41 28 L27 36 Z" fill="#3d312b" />
        <path d="M91 17 L74 28 L87 36 Z" fill="#3d312b" />
        <ellipse cx="57.5" cy="52" rx="20" ry="13.5" fill="#463730" opacity="0.52" />
      </g>
    )
  }
  if (pattern === 'cow') {
    return (
      <g fill="#292422">
        <ellipse cx="34" cy="39" rx="10" ry="7" transform="rotate(-18 34 39)" />
        <ellipse cx="80" cy="43" rx="8.5" ry="11" transform="rotate(14 80 43)" />
        <ellipse cx="43" cy="76" rx="9" ry="6" />
        <circle cx="77" cy="74" r="6.5" />
      </g>
    )
  }
  if (pattern === 'bandaid') {
    return (
      <g>
        {/* Bruised purplish eye ring */}
        <ellipse cx="73" cy="47" rx="12.5" ry="10.5" fill="#6d4c7d" opacity="0.48" />
        {/* Sketchy Oatmeal comic bandaid on cheek */}
        <g transform="translate(24 56) rotate(-22)">
          <rect x="0" y="0" width="17.5" height="7.5" rx="2.6" fill="#e6be94" stroke={INK} strokeWidth="1.9" />
          <rect x="5.5" y="0.5" width="6.5" height="6.5" fill="#f5dec4" stroke={INK} strokeWidth="1.1" />
          <circle cx="2.9" cy="3.8" r="0.8" fill={INK} />
          <circle cx="14.6" cy="3.8" r="0.8" fill={INK} />
        </g>
      </g>
    )
  }
  return null
}

/* Stray Oatmeal curly hairs, belly/flank ticks, & panic sweat drops rendered ABOVE outline */
function CatSurfaceQuirks({ furId, pattern }) {
  return (
    <>
      {/* Subtle Oatmeal flank & chub-roll ink ticks */}
      <g fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" opacity="0.62">
        <path d="M23 70 Q27 72 30 70" />
        <path d="M91 69 Q87 71 84 69" />
        <path d="M52 28 Q57 29.5 62 28" />
      </g>

      {(furId === 'potato' || pattern === 'hairy') && (
        <g fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round">
          <path d="M47 26 Q44 19 49 17" />
          <path d="M67 26 Q71 19 67 16" />
          <path d="M22 44 Q15 40 17 35" />
          <path d="M92 45 Q99 41 97 36" />
          <path d="M21 69 Q15 68 16 64" />
          <path d="M93 70 Q99 71 97 66" />
          <path d="M56 30 Q58 26 55 24" />
        </g>
      )}
      {pattern === 'sweat' && (
        <g>
          <path
            d="M27 32 C24 37.5 23 41 26.5 42.5 C29.5 43.5 31.5 40 29 35.5 Z"
            fill="#74c7e0"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M88 33 C85 38.5 84 42 87.5 43.5 C90.5 44.5 92.5 41 90 36.5 Z"
            fill="#74c7e0"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M82 24 C80 28 80 30.5 82.5 31.5 C84.5 32.2 86 29.5 84.5 26.8 Z"
            fill="#9cd8eb"
            stroke={INK}
            strokeWidth="1.5"
          />
        </g>
      )}
    </>
  )
}

function EyeBags({ lx = 42, rx = 73, ly = 56, ry = 56, width = 7.5 }) {
  return (
    <g fill="none" stroke={BAG} strokeWidth="1.4" strokeLinecap="round" opacity="0.78">
      <path d={`M${lx - width} ${ly} Q${lx} ${ly + 4.2} ${lx + width} ${ly - 0.5}`} />
      <path d={`M${rx - width} ${ry - 0.5} Q${rx} ${ry + 4.2} ${rx + width} ${ry}`} />
    </g>
  )
}

function CatEyes({ eyes, dead, blind }) {
  if (dead) {
    return (
      <g>
        <EyeBags lx={43} rx={72} ly={54.5} ry={54.5} width={6.5} />
        <g stroke={INK} strokeWidth="2.6" strokeLinecap="round">
          <path d="M38 41 L48 51 M47.5 41.5 L38.5 50.5" />
          <path d="M67 42 L77 51.5 M76.5 41.5 L67.5 51.5" />
        </g>
      </g>
    )
  }
  if (blind) {
    return (
      <g>
        {/* Pinched worried brow creases above blindfold */}
        <path d="M37 36 Q43 38 48 35" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M67 35 Q72 38 78 36" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        {/* Crumpled dark-charcoal cloth blindfold + side knot & ribbon tails */}
        <path
          d="M23 41 Q57.5 37 92 41 L90 54 Q57.5 50 25 54 Z"
          fill="#2b2524"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M31 45 Q47 43 62 45.5 M52 49 Q71 47 85 49" fill="none" stroke="#4a413f" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M90 46 L104 40 L102 45 L91 48 Z" fill="#2b2524" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M90 49 L103 55 L99 57 L89 51 Z" fill="#2b2524" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="90" cy="47.5" r="2.8" fill="#3a3230" stroke={INK} strokeWidth="1.8" />
      </g>
    )
  }
  if (eyes === 'lasers') {
    return (
      <g>
        <EyeBags lx={43} rx={72} ly={56.5} ry={56.5} width={7} />
        <path d="M42 46 L-8 36 L-8 48 Z" fill="#e83b32" opacity="0.9" />
        <path d="M42 46 L-8 40 L-8 44.5 Z" fill="#fff099" />
        <path d="M73 46 L124 36 L124 48 Z" fill="#e83b32" opacity="0.9" />
        <path d="M73 46 L124 40 L124 44.5 Z" fill="#fff099" />
        <ellipse cx="43" cy="46" rx="8.2" ry="7.4" fill="#d9423a" stroke={INK} strokeWidth="2.3" />
        <ellipse cx="72" cy="46" rx="8.2" ry="7.4" fill="#d9423a" stroke={INK} strokeWidth="2.3" />
        <circle cx="43" cy="46" r="3.2" fill="#fff099" />
        <circle cx="72" cy="46" r="3.2" fill="#fff099" />
      </g>
    )
  }
  if (eyes === 'spiral') {
    return (
      <g>
        <EyeBags lx={43} rx={72} ly={56.5} ry={56.5} width={7.2} />
        <ellipse cx="43" cy="46" rx="9" ry="8.4" fill={SCLERA} stroke={INK} strokeWidth="2.2" />
        <ellipse cx="72" cy="46" rx="9" ry="8.4" fill={SCLERA} stroke={INK} strokeWidth="2.2" />
        <path
          d="M43 46 C43 44.2 45.8 44.2 45.8 46 C45.8 49 40.2 49.5 39.5 46 C38.8 41.8 45.5 39.8 48.2 44.2"
          fill="none"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M72 46 C72 44.2 74.8 44.2 74.8 46 C74.8 49 69.2 49.5 68.5 46 C67.8 41.8 74.5 39.8 77.2 44.2"
          fill="none"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>
    )
  }
  if (eyes === 'wide') {
    return (
      <g>
        {/* Double under-eye bags + bloodshot huge bulging ovals */}
        <EyeBags lx={42} rx={73} ly={57} ry={57} width={8} />
        <path d="M36 59.5 Q42 62.5 48 59.5 M67 59.5 Q73 62.5 79 59.5" fill="none" stroke={BAG} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        <ellipse cx="42" cy="46" rx="10.2" ry="9.5" fill={SCLERA} stroke={INK} strokeWidth="2.3" />
        <ellipse cx="73" cy="46" rx="10.2" ry="9.5" fill={SCLERA} stroke={INK} strokeWidth="2.3" />
        <path d="M32.5 43 L37 45 M33.5 51 L37.5 49 M82.5 42.5 L78 44.5 M81.5 51 L77.5 49" stroke="#c94044" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="42" cy="46" r="1.6" fill={INK} />
        <circle cx="73" cy="46" r="1.6" fill={INK} />
      </g>
    )
  }
  if (eyes === 'angry') {
    return (
      <g>
        {/* Forehead rage vein */}
        <path d="M54 31 L56.5 34 L54 37 M61 31 L58.5 34 L61 37" fill="none" stroke="#c94044" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <EyeBags lx={43} rx={72} ly={56.5} ry={56.5} width={7} />
        <ellipse cx="43" cy="48" rx="8.2" ry="7" fill="#f7e4e2" stroke={INK} strokeWidth="2.2" />
        <ellipse cx="72" cy="48" rx="8.2" ry="7" fill="#f7e4e2" stroke={INK} strokeWidth="2.2" />
        <circle cx="46.2" cy="48.5" r="1.8" fill={INK} />
        <circle cx="68.8" cy="48.5" r="1.8" fill={INK} />
        {/* Heavy furrowed Oatmeal brows crashing across eyes */}
        <path d="M33 39 L53 45.5" stroke={INK} strokeWidth="2.9" strokeLinecap="round" />
        <path d="M82 39 L62 45.5" stroke={INK} strokeWidth="2.9" strokeLinecap="round" />
      </g>
    )
  }
  if (eyes === 'chill') {
    return (
      <g>
        {/* 3am bruised purple-gray under-eye bags */}
        <path d="M35 55 Q43 60.5 51 55" fill="none" stroke={BAG} strokeWidth="1.7" strokeLinecap="round" opacity="0.88" />
        <path d="M64 55 Q72 60.5 80 55" fill="none" stroke={BAG} strokeWidth="1.7" strokeLinecap="round" opacity="0.88" />
        <path d="M37 58 Q43 61.5 49 58" fill="none" stroke={BAG} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        <path d="M66 58 Q72 61.5 78 58" fill="none" stroke={BAG} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        {/* Heavy half-closed droopy eyes */}
        <path d="M34 46.5 L52 46.5 A9 6.8 0 0 1 34 46.5 Z" fill={SCLERA} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M63 46.5 L81 46.5 A9 6.8 0 0 1 63 46.5 Z" fill={SCLERA} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="43" cy="49.2" r="1.7" fill={INK} />
        <circle cx="72" cy="49.2" r="1.7" fill={INK} />
        <path d="M32.5 46 L53 47" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M62 47 L82.5 46" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      </g>
    )
  }
  if (eyes === 'happy') {
    return (
      <g>
        {/* Manic strained Oatmeal squint + crowded eye bags + temple stress-twitch */}
        <EyeBags lx={43} rx={72} ly={53} ry={53} width={7} />
        <path d="M37 55.5 Q43 58 49 55.5 M66 55.5 Q72 58 78 55.5" fill="none" stroke={BAG} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        <path d="M34 48.5 Q43 39 52 48.5 Q43 45.5 34 48.5 Z" fill={SCLERA} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M63 48.5 Q72 39 81 48.5 Q72 45.5 63 48.5 Z" fill={SCLERA} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="43" cy="45.8" r="1.4" fill={INK} />
        <circle cx="72" cy="45.8" r="1.4" fill={INK} />
        <path d="M32 49 L36 48 M33 51.5 L36.5 50.5 M83 49 L79 48 M82 51.5 L78.5 50.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
        <path d="M81 35 L85 32 M82 38 L87 37" stroke="#c94044" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    )
  }
  if (eyes === 'star') {
    return (
      <g>
        {/* Crisp vector $ eyes inside bulging pale-mint ovals */}
        <EyeBags lx={43} rx={72} ly={56.5} ry={56.5} width={7.2} />
        <ellipse cx="43" cy="46" rx="8.8" ry="8.4" fill="#e7f2e3" stroke={INK} strokeWidth="2.2" />
        <ellipse cx="72" cy="46" rx="8.8" ry="8.4" fill="#e7f2e3" stroke={INK} strokeWidth="2.2" />
        <g fill="none" stroke="#2c7a47" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M43 40 V52 M46 42.6 C44.5 41.2 40.5 41.4 40.5 43.7 C40.5 46 46 45.7 46 48.3 C46 50.6 41.5 51 39.8 49.4" />
          <path d="M72 40 V52 M75 42.6 C73.5 41.2 69.5 41.4 69.5 43.7 C69.5 46 75 45.7 75 48.3 C75 50.6 70.5 51 68.8 49.4" />
        </g>
      </g>
    )
  }
  // Classic Oatmeal lopsided bulging derp ovals + tiny pinprick pupils + eye bags
  return (
    <g>
      <EyeBags lx={41.5} rx={73} ly={56.8} ry={55.5} width={7} />
      <g transform="rotate(-7 41.5 46)">
        <ellipse cx="41.5" cy="46" rx="10" ry="9" fill={SCLERA} stroke={INK} strokeWidth="2.2" />
        <path d="M32.5 45 L35.5 46" stroke="#c94044" strokeWidth="1.3" strokeLinecap="round" />
      </g>
      <g transform="rotate(10 73 47.5)">
        <ellipse cx="73" cy="47.5" rx="7.2" ry="6.6" fill={SCLERA} stroke={INK} strokeWidth="2.2" />
      </g>
      <circle cx="38" cy="43.5" r="1.8" fill={INK} />
      <circle cx="75.8" cy="49.5" r="1.7" fill={INK} />
    </g>
  )
}

function CatMouth({ mouth, dead }) {
  const nose = (
    <path
      d="M55 53.5 L60.5 53.5 L57.7 56.8 Z"
      fill="#c9777e"
      stroke={INK}
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
  )

  if (dead) {
    return (
      <g>
        {nose}
        <path
          d="M48 63 C49 59 66 59 67 63 C66 69 49 69 48 63 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M59 64 C60 74 68 74 65 63" fill="#e86f83" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
      </g>
    )
  }

  if (mouth === 'rainbow') {
    return (
      <g>
        {nose}
        {/* Rainbow-Ralphing Cat chunky comic waterfall */}
        <path d="M47 62 L68 62 L72 93 L43 93 Z" fill="#e34f48" />
        <path d="M50 62 L65 62 L68.5 93 L46.5 93 Z" fill="#eb9438" />
        <path d="M52.5 62 L62.5 62 L65 93 L50 93 Z" fill="#ecd452" />
        <path d="M55 62 L60 62 L61.8 93 L53.2 93 Z" fill="#58b86a" />
        <path d="M56.8 62 L58.6 62 L59.4 93 L56 93 Z" fill="#5598db" />
        <path d="M47 62 L43 93 M68 62 L72 93" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="40" cy="91" r="1.8" fill="#e34f48" stroke={INK} strokeWidth="1.2" />
        <circle cx="75" cy="90" r="1.7" fill="#5598db" stroke={INK} strokeWidth="1.2" />
        <path
          d="M46 62.5 C47 57.5 68 57.5 69 62.5 C65 65.5 50 65.5 46 62.5 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>
    )
  }

  if (mouth === 'drool') {
    return (
      <g>
        {nose}
        <path
          d="M46 61 C50 58 65 58 69 61 C67 71 62 72 57.5 72 C53 72 48 71 46 61 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M50 60 L52 63.5 L54.5 60.5" fill={SCLERA} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <path
          d="M61 65 C63 73 67 84 63.5 89 C60.5 92 57 89 57.8 83 C58.3 77 58 70 58 66 Z"
          fill="#7fc8db"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="62" cy="83.5" r="1.4" fill="#dff5fa" />
      </g>
    )
  }

  if (mouth === 'beard') {
    return (
      <g>
        {/* Shaggy Oatmeal ink-tuft beard framing gaping maroon mouth */}
        <path
          d="M36 56 L40 66 L36 74 L43 78 L46 85 L52 82 L57.5 88 L63 82 L69 85 L72 78 L79 74 L75 66 L79 56 C71 60 64 58 57.5 58 C51 58 44 60 36 56 Z"
          fill="#66564a"
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M43 65 L45 77 M51 69 L51 80 M64 69 L64 80 M72 65 L70 77" stroke="#362c25" strokeWidth="1.5" strokeLinecap="round" />
        {/* Gaping dark-maroon mouth with uneven ragged teeth inside beard */}
        <path
          d="M49 62 C52 59 63 59 66 62 C66 70 62 73 57.5 73 C53 73 49 70 49 62 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M52 61 L53.5 64.5 L55.5 61 L58 64 L60.5 61 L62.5 64" fill={SCLERA} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        {/* Tiny bone tucked into beard tufts */}
        <g transform="translate(65 73) rotate(22)">
          <line x1="0" y1="2.8" x2="10" y2="2.8" stroke="#efe9da" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="0" cy="1.6" r="1.7" fill="#efe9da" stroke={INK} strokeWidth="1.1" />
          <circle cx="0" cy="4" r="1.7" fill="#efe9da" stroke={INK} strokeWidth="1.1" />
          <circle cx="10" cy="1.6" r="1.7" fill="#efe9da" stroke={INK} strokeWidth="1.1" />
          <circle cx="10" cy="4" r="1.7" fill="#efe9da" stroke={INK} strokeWidth="1.1" />
        </g>
        {nose}
      </g>
    )
  }

  if (mouth === 'blep') {
    return (
      <g>
        {/* Floppy lumpy Oatmeal tongue lolling from tiny maroon gap */}
        <path
          d="M55 61 C56 72 62 80 68 76 C71.5 73 69 65.5 62.5 61.5 Z"
          fill="#e86f83"
          stroke={INK}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M59 65 Q62.5 70 65 72" fill="none" stroke="#b8485c" strokeWidth="1.4" strokeLinecap="round" />
        {nose}
        <path
          d="M49 61 C52 59 63 59 66 61 C64 64 51 64 49 61 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    )
  }

  if (mouth === 'fangs') {
    return (
      <g>
        {nose}
        {/* Wide crooked open snarl with jagged snaggle-teeth + fangs */}
        <path
          d="M45 62 C51 59 64 59 70 61.5 C68.5 70 62 72 57.5 72 C52 72 46.5 69.5 45 62 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M47.5 61.5 L50 69 L53 61.5 Z" fill={SCLERA} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M55 61 L56.5 65 L59 61 L61 65 L63 61" fill={SCLERA} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M68 61.5 L65.5 68.5 L63 61.5 Z" fill={SCLERA} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
      </g>
    )
  }

  if (mouth === 'scream') {
    return (
      <g>
        {nose}
        {/* Huge arched gaping Oatmeal cavern with jagged teeth + tongue + uvula */}
        <path
          d="M44 63 C45 56 70 56 71 63 C72.5 76 65.5 80 57.5 80 C49.5 80 42.5 76 44 63 Z"
          fill={CAVITY}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M48 60.5 L50.5 64.5 L53.5 60.5 L57.5 64.5 L61.5 60.5 L64.5 64.5 L67 60.5" fill={SCLERA} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M55.5 62.5 C55.5 68 59.5 68 59.5 62.5" fill="#d96c7d" stroke={INK} strokeWidth="1.3" />
        <path d="M49 77 Q57.5 71 66 77" fill="#c95768" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M51 78 L53 75.5 L55.5 78.5 M60 78.5 L62.5 75.5 L64.5 78" fill={SCLERA} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      </g>
    )
  }

  if (mouth === 'smug') {
    return (
      <g>
        {nose}
        <path d="M48 63 Q60 66 70 58" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M68.5 56.5 L71.5 60" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M62 62.5 L64.5 65.2 L66.2 61 Z" fill={SCLERA} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      </g>
    )
  }

  // Deadpan Oatmeal stub-mouth with tiny gap & tooth speck (NOT cute :3)
  return (
    <g>
      {nose}
      <path d="M51 62.5 Q57.5 61 64 62.5" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
      <ellipse cx="57.5" cy="64" rx="3.4" ry="2.6" fill={CAVITY} stroke={INK} strokeWidth="1.8" />
      <rect x="56.5" y="61.8" width="2" height="1.8" fill={SCLERA} />
    </g>
  )
}

function CatHatFront({ hat, isTower }) {
  const effectiveHat = hat !== 'none' ? hat : (isTower ? 'crown' : 'none')
  if (effectiveHat === 'none' || effectiveHat === 'toast') return null

  if (effectiveHat === 'cone') {
    return (
      <path
        d="M25 78 Q58 88 91 78"
        fill="none"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    )
  }

  if (effectiveHat === 'underwear') {
    return (
      <g transform="rotate(-3 58 24)">
        <path
          d="M26 27 C29 12 87 12 90 27 L85 34 C75 30 67 35 63 38 L52 38 C48 35 40 30 31 34 Z"
          fill="#f2ede0"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M27 24 Q58 19.5 89 24 L88 28.5 Q58 24 28 28.5 Z"
          fill="#cfd6de"
          stroke={INK}
          strokeWidth="1.8"
        />
        <path d="M30 26 Q58 21.8 86 26" fill="none" stroke="#c94448" strokeWidth="1.5" />
        <path d="M51 28 Q57.5 34 57.5 38 M64 28 Q57.5 34 57.5 38" fill="none" stroke="#9aa0a8" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    )
  }

  if (effectiveHat === 'poop') {
    return (
      <g transform="rotate(4 58 20)">
        <path d="M38 11 Q35 6 39 2 M79 11 Q82 6 78 2" fill="none" stroke="#7eb856" strokeWidth="1.8" strokeLinecap="round" />
        <path
          d="M36 28 C34 21 44 19 58 19 C72 19 82 21 80 28 C76 31 40 31 36 28 Z"
          fill="#704526"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M42 21 C41 14 49 12 58 12 C67 12 75 14 74 21 Z"
          fill="#80502c"
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M49 13 C50 7 56 2 61 3 C59 7 66 8 67 13 Z"
          fill="#915b34"
          stroke={INK}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </g>
    )
  }

  if (effectiveHat === 'tin') {
    return (
      <g>
        <path
          d="M28 29 L42 14 L57 -3 L72 14 L88 29 L73 26 L58 30 L42 26 Z"
          fill="#bcc4cc"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M57 -3 L66 -7.5" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="67" cy="-8" r="2.2" fill="#d9e0e8" stroke={INK} strokeWidth="1.7" />
        <path d="M44 25 L57 4 L69 25 M40 18 L55 14 L71 19" fill="none" stroke="#858e99" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
    )
  }

  if (effectiveHat === 'taco') {
    return (
      <g transform="rotate(-4 58 22)">
        <path d="M33 28 Q45 11 58 15 Q71 10 83 28 Z" fill="#5ca350" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <circle cx="47" cy="20" r="3.2" fill="#c94848" stroke={INK} strokeWidth="1.5" />
        <circle cx="67" cy="19" r="3.2" fill="#c94848" stroke={INK} strokeWidth="1.5" />
        <path d="M29 29 C32 9 84 9 87 29 Z" fill="#e5b84b" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="44" cy="22" r="1.3" fill="#ad802b" />
        <circle cx="58" cy="17" r="1.3" fill="#ad802b" />
        <circle cx="72" cy="23" r="1.3" fill="#ad802b" />
      </g>
    )
  }

  if (effectiveHat === 'melon') {
    return (
      <g transform="rotate(3 58 22)">
        <path d="M29 29 C32 8 84 8 87 29 Z" fill="#4b9954" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M43 14 Q41 21 42 28 M58 12 L58 28 M73 14 Q75 21 74 28" stroke="#295e30" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M31 28 Q58 24 85 28" fill="none" stroke="#d6ebc4" strokeWidth="2" />
      </g>
    )
  }

  if (effectiveHat === 'crown') {
    return (
      <g transform="rotate(-9 58 22)">
        <path
          d="M38 28 L35 11 L49 18 L58 6 L67 18 L81 11 L78 28 Z"
          fill="#deb548"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <circle cx="58" cy="21" r="2.3" fill="#c94448" stroke={INK} strokeWidth="1.2" />
        <circle cx="46" cy="23" r="1.8" fill="#5a9ec7" stroke={INK} strokeWidth="1.1" />
        <circle cx="70" cy="23" r="1.8" fill="#5a9ec7" stroke={INK} strokeWidth="1.1" />
      </g>
    )
  }

  if (effectiveHat === 'wizard') {
    return (
      <g>
        {/* Alter The Future 3x crooked midnight-indigo wizard hat + buckle + moons & stars */}
        <path
          d="M25 29 C36 25 42 23 44 21 L52 -3 C55 -7 60 -5 63 -2 C61 5 64 13 73 22 C80 24 86 25 90 27 C77 31 39 32 25 29 Z"
          fill="#223259"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Subtle lighter rim highlight */}
        <path d="M29 28 Q58 24 86 26.5" fill="none" stroke="#2c406e" strokeWidth="2" strokeLinecap="round" />
        {/* Band & tarnished brass buckle */}
        <path d="M43 22 Q58 19.5 72 22 L73 25.5 Q58 23 42 25.5 Z" fill="#18223d" stroke={INK} strokeWidth="1.5" />
        <rect x="53.5" y="19.5" width="8.5" height="6.8" rx="1" fill="none" stroke="#9c8442" strokeWidth="2" />
        <rect x="53.5" y="19.5" width="8.5" height="6.8" rx="1" fill="none" stroke={INK} strokeWidth="0.8" />
        {/* Tiny crescent moons & 4-point stars */}
        <path d="M55 6 A2.6 2.6 0 1 0 55 11 A2 2 0 1 1 55 6 Z" fill={SCLERA} />
        <path d="M62 12 L63 14.2 L65.2 15 L63 15.8 L62 18 L61 15.8 L58.8 15 L61 14.2 Z" fill={SCLERA} />
        <circle cx="49" cy="15.5" r="1.1" fill={SCLERA} />
      </g>
    )
  }

  if (effectiveHat === 'bomb') {
    return (
      <g>
        <circle cx="58" cy="18" r="11.5" fill="#323033" stroke={INK} strokeWidth="2.4" />
        <rect x="54" y="4.5" width="8" height="4.5" rx="1.4" fill="#524d52" stroke={INK} strokeWidth="1.8" />
        <path d="M58 4.5 Q64 -2 72 2" fill="none" stroke="#c9ae88" strokeWidth="2.1" strokeLinecap="round" />
        <path
          d="M73 -3 L75.5 1.2 L80 0.5 L76.8 4 L79 7.8 L74.5 6 L71 8.5 L72 4.2 L68.5 1.8 L72.5 1.4 Z"
          fill="#e85a2a"
          stroke="#f2d255"
          strokeWidth="1.1"
        />
        <circle cx="53.5" cy="15" r="2.2" fill="rgba(255,255,255,0.24)" />
      </g>
    )
  }

  if (effectiveHat === 'party') {
    return (
      <g transform="rotate(6 58 22)">
        <path d="M40 28 L58 2 L76 28 Z" fill="#d96278" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
        <circle cx="55" cy="18" r="2.2" fill="#e6c865" />
        <circle cx="64" cy="23" r="1.9" fill="#74bfd6" />
        <circle cx="58" cy="2.5" r="3.6" fill="#e6c865" stroke={INK} strokeWidth="1.8" />
      </g>
    )
  }

  if (effectiveHat === 'beanie') {
    return (
      <g transform="rotate(-4 58 24)">
        <path d="M32 29 C34 11 82 11 84 29 Z" fill="#d95c3f" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
        <rect x="30" y="24" width="56" height="6.8" rx="3" fill="#bd482d" stroke={INK} strokeWidth="2.1" />
        <path d="M40 24.5 V30 M49 24.5 V30 M58 24.5 V30 M67 24.5 V30 M76 24.5 V30" stroke={INK} strokeWidth="1.2" opacity="0.4" />
        <circle cx="58" cy="11" r="4" fill="#d95c3f" stroke={INK} strokeWidth="2" />
      </g>
    )
  }

  return null
}

function CatAccessory({ acc, fur }) {
  if (acc === 'knife') {
    return (
      <g>
        <path
          d="M99 57 L101 19 C112 22 116 41 110 57 Z"
          fill="#cfd6de"
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M104 26 L103 52" stroke={SCLERA} strokeWidth="1.6" strokeLinecap="round" />
        <rect x="97" y="56" width="13" height="4.6" rx="1.3" fill="#735238" stroke={INK} strokeWidth="1.8" />
        <rect x="99.5" y="60" width="7.5" height="16" rx="2.6" fill="#453328" stroke={INK} strokeWidth="2" />
        {/* Stubby Oatmeal paw gripping knife handle */}
        <ellipse cx="101.5" cy="68" rx="5.8" ry="4.6" fill={fur.fill} stroke={INK} strokeWidth="2.2" />
      </g>
    )
  }
  if (acc === 'stink') {
    return (
      <g>
        <path d="M6 34 Q1 25 7 18 Q12 11 7 4" fill="none" stroke="#7eb856" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M109 36 Q115 27 109 19 Q104 12 110 5" fill="none" stroke="#7eb856" strokeWidth="2.1" strokeLinecap="round" />
        <ellipse cx="13" cy="13" rx="3" ry="1.9" fill={INK} />
        <ellipse cx="12" cy="10.2" rx="2.1" ry="1.2" fill="#e6eef5" stroke={INK} strokeWidth="0.9" />
        <ellipse cx="104" cy="15" rx="2.9" ry="1.9" fill={INK} />
        <ellipse cx="105" cy="12.2" rx="2.1" ry="1.2" fill="#e6eef5" stroke={INK} strokeWidth="0.9" />
        <ellipse cx="111" cy="54" rx="2.5" ry="1.7" fill={INK} />
        <ellipse cx="112" cy="51.6" rx="1.9" ry="1.1" fill="#e6eef5" stroke={INK} strokeWidth="0.8" />
      </g>
    )
  }
  if (acc === 'fish') {
    return (
      <g transform="translate(65 62) rotate(16)">
        <line x1="0" y1="6" x2="25" y2="6" stroke="#efe9da" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="0" y1="6" x2="25" y2="6" stroke={INK} strokeWidth="1.2" />
        <path d="M8 1.5 L8 10.5 M14 2 L14 10 M19.5 2.8 L19.5 9.2" stroke="#efe9da" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M8 1.5 L8 10.5 M14 2 L14 10 M19.5 2.8 L19.5 9.2" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
        <path d="M24 6 L32 1.2 L30 6 L32 10.8 Z" fill="#efe9da" stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
      </g>
    )
  }
  if (acc === 'shades') {
    return (
      <g>
        <path
          d="M27 40 H88 V45 H84 V50 H79 V53 H65 V50 H61 V45 H54 V50 H50 V53 H36 V50 H31 V45 H27 Z"
          fill={INK}
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <rect x="34" y="43" width="3.8" height="2.8" fill={SCLERA} />
        <rect x="37.8" y="45.8" width="3.8" height="2.8" fill={SCLERA} />
        <rect x="64" y="43" width="3.8" height="2.8" fill={SCLERA} />
        <rect x="67.8" y="45.8" width="3.8" height="2.8" fill={SCLERA} />
      </g>
    )
  }
  if (acc === 'bowtie') {
    return (
      <g>
        <path d="M57.5 75 L45.5 69.5 L45.5 80.5 Z" fill="#c94448" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M57.5 75 L69.5 69.5 L69.5 80.5 Z" fill="#c94448" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <circle cx="57.5" cy="75" r="3" fill="#db6553" stroke={INK} strokeWidth="1.9" />
      </g>
    )
  }
  if (acc === 'scarf') {
    return (
      <g>
        <path d="M31 72 Q57.5 78 84 72 L86 80 Q57.5 85 29 80 Z" fill="#c94448" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M44 74.5 L43 81 M57.5 75.5 L57.5 82.5 M71 74.5 L72 81" stroke="#e0b858" strokeWidth="2.5" />
      </g>
    )
  }
  if (acc === 'monocle') {
    return (
      <g>
        <circle cx="72.5" cy="47" r="10.2" fill="rgba(166, 214, 238, 0.22)" stroke="#d6ab49" strokeWidth="2.3" />
        <path d="M82.5 51 Q86.5 64 80.5 75" fill="none" stroke="#d6ab49" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    )
  }
  if (acc === 'collar') {
    return (
      <g>
        <path d="M34 73 Q57.5 79 81 73" fill="none" stroke="#c94448" strokeWidth="4.6" strokeLinecap="round" />
        <path d="M34 73 Q57.5 79 81 73" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="57.5" cy="78.5" r="4.1" fill="#deb548" stroke={INK} strokeWidth="1.9" />
      </g>
    )
  }
  return null
}

export default React.memo(function CatAvatar({
  avatar = null,
  name = '',
  size = 50,
  dead = false,
  blind = false,
  isTower = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '')
  const cfg = normalizeAvatar(avatar, name)
  const fur = FUR_MAP[cfg.fur] || FUR_MAP.ginger
  const clipId = `cat-body-${uid}`

  const width = Math.round(size * 1.24)
  const height = size

  // Lumpy, slightly asymmetrical Oatmeal bean/pear-loaf silhouette with tiny crown ears
  const bodyPath = cfg.fur === 'potato'
    ? 'M22 86 C17 69 18 46 27 34 C31 27 36 25 43 27 C52 24 64 23 73 27 C80 24 86 27 89 35 C97 48 98 69 92 86 C75 88 40 88 22 86 Z'
    : 'M23 86 C18 70 19 46 29 33 L26 20 C26 18 28 18 30 20 L40 27 C50 24 65 24 76 27 L86 19 C88 18 90 19 89 22 L84 31 C94 42 97 65 92 86 C75 88 40 88 23 86 Z'

  const pawFill = cfg.pattern === 'tuxedo' ? '#f5efe2' : fur.fill

  return (
    <svg
      className={`cat-avatar-svg ${dead ? 'is-dead' : ''} ${className}`.trim()}
      width={width}
      height={height}
      viewBox="-10 -12 136 110"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={bodyPath} />
        </clipPath>
      </defs>

      {/* Back layer for wrap-around hats (Toast / Cone of Shame) */}
      <CatHatBack hat={cfg.hat} />

      {/* Wobbly tilted ghost halo when dead */}
      {dead && (
        <ellipse
          cx="57"
          cy="9"
          rx="16"
          ry="4"
          transform="rotate(-6 57 9)"
          fill="none"
          stroke="#e6c35c"
          strokeWidth="2.2"
        />
      )}

      {/* Curved S-tail tucked behind left rump */}
      <g>
        <path
          d="M21 78 C10 80 6 70 10 61 C12 56 17 55 17 59 C17 62 14 63 14 67 C14 72 18 73 21 72 Z"
          fill={cfg.pattern === 'siamese' ? '#3d312b' : fur.fill}
          stroke={INK}
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path d="M12 69 Q13 73 16 74" fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
      </g>

      {/* Lumpy Oatmeal Bean/Loaf Cat Body */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="14" y="10" width="88" height="80" fill={fur.fill} />
        <path d="M16 72 Q58 82 99 72 L99 92 L16 92 Z" fill={fur.shade} opacity="0.32" />
        <CatFurDetails furId={cfg.fur} fur={fur} />
        <CatPattern pattern={cfg.pattern} fur={fur} />
      </g>

      {/* Tiny inner ear notches (hidden for lumpy potato cat) */}
      {cfg.fur !== 'potato' && (
        <>
          <path d="M29 22 L36 27 L31 30 Z" fill={fur.ear} />
          <path d="M86 21.5 L79 27 L83.5 30 Z" fill={fur.ear} />
        </>
      )}

      {/* Crisp Oatmeal comic ink contour */}
      <path
        d={bodyPath}
        fill="none"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Stray hairs, flank ticks & panic sweat drops */}
      <CatSurfaceQuirks furId={cfg.fur} pattern={cfg.pattern} />

      {/* Crooked chaotic whiskers (cleared above S-tail) */}
      <g stroke={INK} strokeWidth="1.6" strokeLinecap="round">
        <path d="M11 47 L23 50" />
        <path d="M9 53.5 L22 54" />
        <path d="M13 59 L23 57.5" />
        <path d="M104 46.5 L92 50" />
        <path d="M106 53.5 L93 54" />
        <path d="M103 59.5 L92 57.5" />
      </g>

      {/* Tiny stubby Oatmeal paws resting on the nameplate */}
      <g>
        <ellipse cx="35" cy="86" rx="4.8" ry="3.6" fill={pawFill} stroke={INK} strokeWidth="2.2" />
        <path d="M33.5 85.5 L33.5 88.8 M36.5 85.5 L36.5 88.8" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="80" cy="86" rx="4.8" ry="3.6" fill={pawFill} stroke={INK} strokeWidth="2.2" />
        <path d="M78.5 85.5 L78.5 88.8 M81.5 85.5 L81.5 88.8" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      </g>

      {/* Expressive unhinged Oatmeal face */}
      <CatEyes eyes={cfg.eyes} dead={dead} blind={blind} />
      <CatMouth mouth={cfg.mouth} dead={dead} />

      {/* Hat front & accessories */}
      <CatHatFront hat={cfg.hat} isTower={isTower && !dead} />
      <CatAccessory acc={cfg.acc} fur={fur} />
    </svg>
  )
})
