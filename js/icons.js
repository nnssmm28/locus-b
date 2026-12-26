const paths={
lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
home:'<path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
work:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M9 7V4h6v3M3 13h18m-9 0v2"/>',
life:'<path d="M20 5c-2-2-6-2-8 1-2-3-6-3-8-1-5 5 2 11 8 16 6-5 13-11 8-16Z"/><path d="M5 12h4l2-4 2 7 2-3h4"/>',
note:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M12 8h5m-5 4h5m-5 4h3M3 7h4M3 12h4M3 17h4"/>',
plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', settings:'<circle cx="12" cy="12" r="3.1"/><path d="M10.7 3h2.6l.8 2.6 2 .8 2.4-1.2 1.8 1.8-1.2 2.4.8 2 2.6.8v2.6l-2.6.8-.8 2 1.2 2.4-1.8 1.8-2.4-1.2-2 .8-.8 2.6h-2.6l-.8-2.6-2-.8-2.4 1.2-1.8-1.8 1.2-2.4-.8-2L1.5 14.8v-2.6l2.6-.8.8-2-1.2-2.4 1.8-1.8 2.4 1.2 2-.8Z" transform="translate(.6 -.6) scale(.95)"/>',
moon:'<path d="M20 15a8.5 8.5 0 0 1-11-11 8.8 8.8 0 1 0 11 11Z"/>',
back:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',check:'<path d="m5 12 4 4 10-10"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
book:'<path d="M12 5v15m0-15c-3-2-6-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V3c-4-1-7 0-10 2Z"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
task:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
meal:'<path d="M5 3v7m3-7v7m-6-7v7c0 3 6 3 6 0M5 13v8M17 3c-4 4-4 8 0 8h2V3m0 8v10"/>',
exercise:'<path d="M5 8v8m-3-5v2m17-5v8m3-5v2M5 12h14"/>',
link:'<path d="M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2"/>',
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
pin:'<path d="m8 3 9 9-3 1-2 5-6-6 5-2 1-3M9 15l-5 5"/>',
edit:'<path d="m4 16 12-12 4 4-12 12H4v-4Z"/>',
trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
chart:'<path d="M4 3v18h17M7 15l4-5 4 3 5-7"/>',
arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'
};
export const icon=(name,cls='')=>'<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.note)+'</svg>';
