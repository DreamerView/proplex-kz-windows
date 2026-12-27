// Компактные значки просмотра, сетка 24 × 24.
const paths={
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  fit:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M8 8h8v8H8z',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink:'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6',
  ruler:'M3 15L15 3l6 6L9 21zM7 11l3 3m0-6 2 2m1-5 3 3',
  grid:'M3 4h18v16H3zM12 4v16M3 12h18',
  open:'M3 20V4h17v16M5 4l10 3v15L5 20zM11 13h1',
  close:'M4 21V3h16v18zM8 3v18m7-9h2',
  flip:'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6m6 4a8 8 0 0 1-14 3l-2-3m0 6v-6h6',
  down:'M6 9l6 6 6-6',check:'M4 12l5 5L20 6',x:'M6 6l12 12M18 6L6 18'
};
export default {
  props:{name:String},
  template:'<svg class="lv-icon" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path :d="paths[name]"/></svg>',
  setup(){return {paths};}
};
