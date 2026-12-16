/** Three paper faces share the same crease. */
export function Fold() {
  return (
    <svg class="fold" viewBox="0 0 470 162" fill="none" aria-hidden="true">
      <defs>
        <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#b3bfd6" />
        </pattern>
        <linearGradient id="flap" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#537cff" />
          <stop offset="1" stop-color="#2d4de5" />
        </linearGradient>
      </defs>
      <path fill="url(#dots)" opacity=".62" d="M10 13h447v138H10z" />
      <g stroke="#91a2bf" stroke-width="1.5" stroke-dasharray="3 5" stroke-linecap="round">
        <path d="M21 99C49 82 69 81 96 82M155 79h40c31 0 27-53 58-53h64M223 81h159M194 81c42 0 41 55 76 55h62" />
      </g>
      <g transform="rotate(-8 116 80)">
        <path
          d="M70 43h65l21 23v65H70z"
          fill="#e9ecff"
          stroke="#192a69"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M76 37h65l21 23v65H76z"
          fill="#fff"
          stroke="#192a69"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M141 37v23h21"
          fill="#c5d0ff"
          stroke="#192a69"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <path
          d="M105 67h-4q-5 0-5 5v5q0 5-6 5 6 0 6 5v5q0 5 5 5h4M129 67h4q5 0 5 5v5q0 5 6 5-6 0-6 5v5q0 5-5 5h-4M121 66l-8 32"
          stroke="#3b59ee"
          stroke-width="3.6"
          stroke-linecap="round"
        />
        <path
          d="M93 51h24M92 112h37M134 112h11"
          stroke="#9cacda"
          stroke-width="2.4"
          stroke-linecap="round"
        />
      </g>
      <g stroke="#162671" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
        <path d="M179 80l97-34-28 66-24-20-16 13-4-23z" fill="#3958ed" />
        <path d="M179 80l97-34-72 36z" fill="#d7e5ff" />
        <path d="M208 105l68-59-53 46z" fill="#2138a0" />
        <path d="M208 105l-4-23 72-36z" fill="#94aeff" />
        <path d="M223 92l53-46-28 66z" fill="url(#flap)" />
      </g>
      <g transform="rotate(-3 345 36)" stroke="#1b2e6d" stroke-width="1.6">
        <rect x="299" y="12" width="88" height="45" rx="7" fill="#a9bafd" />
        <rect x="299" y="9" width="88" height="45" rx="7" fill="white" />
        <path d="M299 21h88" />
        <circle cx="307" cy="15" r="1.5" fill="#324feb" stroke="none" />
        <circle cx="313" cy="15" r="1.5" fill="#a8baf4" stroke="none" />
        <rect x="308" y="28" width="21" height="18" rx="2" fill="#4362f5" stroke="none" />
        <path
          d="M336 31h41m-41 7h32m-32 7h22"
          stroke="#91a5d7"
          stroke-width="2.6"
          stroke-linecap="round"
        />
      </g>
      <g transform="rotate(5 383 85)">
        <rect
          x="343"
          y="66"
          width="77"
          height="43"
          rx="7"
          fill="#97accd"
          stroke="#142350"
          stroke-width="1.6"
        />
        <rect
          x="343"
          y="63"
          width="77"
          height="43"
          rx="7"
          fill="#172442"
          stroke="#142350"
          stroke-width="1.6"
        />
        <path
          d="M357 76l9 8-9 8m16 0h13"
          stroke="#f8fbff"
          stroke-width="3.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="408" cy="73" r="2" fill="#a2e69b" />
      </g>
      <g transform="rotate(-7 312 128)" stroke="#162354" stroke-width="1.7">
        <rect x="282" y="106" width="68" height="44" rx="10" fill="#eb7b48" />
        <rect x="282" y="103" width="68" height="44" rx="10" fill="#ffb568" />
        <path
          d="M308 112q1.5 11 12 13-10.5 2-12 13-2-11-12-13 10-2 12-13zM330 111q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7z"
          fill="#fff5e2"
        />
      </g>
      <g stroke="#253a7c" stroke-width="1.8" stroke-linecap="round">
        <path d="M47 45h11m-5.5-5.5v11m368-21h9m-4.5-4.5v9M184 129h9m-4.5-4.5v9" />
      </g>
    </svg>
  )
}
