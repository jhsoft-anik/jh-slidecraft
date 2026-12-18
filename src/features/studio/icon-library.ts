/**
 * Lucide vector sticker library.
 *
 * Generated from the lucide-react icon set. Each entry keeps the raw SVG
 * node so the same path data is used by the on-canvas renderer, the PNG
 * exporter and the OOXML exporter — one source of truth, three outputs.
 */

export type IconCategory = 'business' | 'education' | 'tech' | 'arrows' | 'status';

export type IconNodeEntry = [tag: string, attrs: Record<string, string | number>];

export interface SlideIcon {
  id: string;
  label: string;
  category: IconCategory;
  node: IconNodeEntry[];
}

export const ICON_CATEGORY_ORDER: IconCategory[] = ['business', 'education', 'tech', 'arrows', 'status'];

const RAW: SlideIcon[] = [
  { id: 'briefcase', label: 'Briefcase', category: 'business', node: [["path",{"d":"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16","key":"jecpp"}],["rect",{"width":"20","height":"14","x":"2","y":"6","rx":"2","key":"i6l2r4"}]] },
  { id: 'building-2', label: 'Building2', category: 'business', node: [["path",{"d":"M10 12h4","key":"a56b0p"}],["path",{"d":"M10 8h4","key":"1sr2af"}],["path",{"d":"M14 21v-3a2 2 0 0 0-4 0v3","key":"1rgiei"}],["path",{"d":"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2","key":"secmi2"}],["path",{"d":"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16","key":"16ra0t"}]] },
  { id: 'trending-up', label: 'TrendingUp', category: 'business', node: [["path",{"d":"M16 7h6v6","key":"box55l"}],["path",{"d":"m22 7-8.5 8.5-5-5L2 17","key":"1t1m79"}]] },
  { id: 'dollar-sign', label: 'DollarSign', category: 'business', node: [["path",{"d":"M12 3v18","key":"108xh3"}],["path",{"d":"M17 5H9.5a1 1 0 000 7h5a1 1 0 010 7H6","key":"pwzcbw"}]] },
  { id: 'pie-chart', label: 'PieChart', category: 'business', node: [["path",{"d":"M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z","key":"pzmjnu"}],["path",{"d":"M21.21 15.89A10 10 0 1 1 8 2.83","key":"k2fpak"}]] },
  { id: 'handshake', label: 'Handshake', category: 'business', node: [["path",{"d":"m11 17 2 2a1 1 0 1 0 3-3","key":"efffak"}],["path",{"d":"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4","key":"9pr0kb"}],["path",{"d":"m21 3 1 11h-2","key":"1tisrp"}],["path",{"d":"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3","key":"1uvwmv"}],["path",{"d":"M3 4h8","key":"1ep09j"}]] },
  { id: 'target', label: 'Target', category: 'business', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["circle",{"cx":"12","cy":"12","r":"6","key":"1vlfrh"}],["circle",{"cx":"12","cy":"12","r":"2","key":"1c9p78"}]] },
  { id: 'award', label: 'Award', category: 'business', node: [["path",{"d":"m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526","key":"1yiouv"}],["circle",{"cx":"12","cy":"8","r":"6","key":"1vp47v"}]] },
  { id: 'shopping-cart', label: 'ShoppingCart', category: 'business', node: [["path",{"d":"m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18","key":"uebgi3"}],["path",{"d":"M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25","key":"1j7c9p"}],["circle",{"cx":"18","cy":"20","r":"2","key":"t9985n"}],["circle",{"cx":"8","cy":"20","r":"2","key":"ckkr5m"}]] },
  { id: 'credit-card', label: 'CreditCard', category: 'business', node: [["rect",{"width":"20","height":"14","x":"2","y":"5","rx":"2","key":"ynyp8z"}],["line",{"x1":"2","x2":"22","y1":"10","y2":"10","key":"1b3vmo"}],["path",{"d":"M6 14h2","key":"mk7k0u"}]] },
  { id: 'users', label: 'Users', category: 'business', node: [["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","key":"1yyitq"}],["path",{"d":"M16 3.128a4 4 0 0 1 0 7.744","key":"16gr8j"}],["path",{"d":"M22 21v-2a4 4 0 0 0-3-3.87","key":"kshegd"}],["circle",{"cx":"9","cy":"7","r":"4","key":"nufk8"}]] },
  { id: 'presentation', label: 'Presentation', category: 'business', node: [["path",{"d":"M2 3h20","key":"91anmk"}],["path",{"d":"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3","key":"2k9sn8"}],["path",{"d":"m7 21 5-5 5 5","key":"bip4we"}]] },
  { id: 'graduation-cap', label: 'GraduationCap', category: 'education', node: [["path",{"d":"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z","key":"j76jl0"}],["path",{"d":"M22 10v6","key":"1lu8f3"}],["path",{"d":"M6 12.5V16a6 3 0 0 0 12 0v-3.5","key":"1r8lef"}]] },
  { id: 'book-open', label: 'BookOpen', category: 'education', node: [["path",{"d":"M12 5v16","key":"1f6ucr"}],["path",{"d":"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z","key":"1fyvmf"}]] },
  { id: 'library', label: 'Library', category: 'education', node: [["path",{"d":"m16 6 4 14","key":"ji33uf"}],["path",{"d":"M12 6v14","key":"1n7gus"}],["path",{"d":"M8 8v12","key":"1gg7y9"}],["path",{"d":"M4 4v16","key":"6qkkli"}]] },
  { id: 'pencil', label: 'Pencil', category: 'education', node: [["path",{"d":"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z","key":"1a8usu"}],["path",{"d":"m15 5 4 4","key":"1mk7zo"}]] },
  { id: 'clipboard-list', label: 'ClipboardList', category: 'education', node: [["rect",{"width":"8","height":"4","x":"8","y":"2","rx":"1","ry":"1","key":"tgr4d6"}],["path",{"d":"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2","key":"116196"}],["path",{"d":"M12 11h4","key":"1jrz19"}],["path",{"d":"M12 16h4","key":"n85exb"}],["path",{"d":"M8 11h.01","key":"1dfujw"}],["path",{"d":"M8 16h.01","key":"18s6g9"}]] },
  { id: 'lightbulb', label: 'Lightbulb', category: 'education', node: [["path",{"d":"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5","key":"1gvzjb"}],["path",{"d":"M9 18h6","key":"x1upvd"}],["path",{"d":"M10 22h4","key":"ceow96"}]] },
  { id: 'beaker', label: 'Beaker', category: 'education', node: [["path",{"d":"M4.5 3h15","key":"c7n0jr"}],["path",{"d":"M6 3v16a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3","key":"m1uhx7"}],["path",{"d":"M6 14h12","key":"4cwo0f"}]] },
  { id: 'calculator', label: 'Calculator', category: 'education', node: [["rect",{"width":"16","height":"20","x":"4","y":"2","rx":"2","key":"1nb95v"}],["line",{"x1":"8","x2":"16","y1":"6","y2":"6","key":"x4nwl0"}],["line",{"x1":"16","x2":"16","y1":"14","y2":"18","key":"wjye3r"}],["path",{"d":"M16 10h.01","key":"1m94wz"}],["path",{"d":"M12 10h.01","key":"1nrarc"}],["path",{"d":"M8 10h.01","key":"19clt8"}],["path",{"d":"M12 14h.01","key":"1etili"}],["path",{"d":"M8 14h.01","key":"6423bh"}],["path",{"d":"M12 18h.01","key":"mhygvu"}],["path",{"d":"M8 18h.01","key":"lrp35t"}]] },
  { id: 'school', label: 'School', category: 'education', node: [["path",{"d":"M14 21v-3a2 2 0 0 0-4 0v3","key":"1rgiei"}],["path",{"d":"M18 4.933V21","key":"tjwmp4"}],["path",{"d":"m4 6 7.106-3.79a2 2 0 0 1 1.788 0L20 6","key":"zywc2d"}],["path",{"d":"m6 11-3.52 2.147a1 1 0 0 0-.48.854V19a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a1 1 0 0 0-.48-.853L18 11","key":"1d4ql0"}],["path",{"d":"M6 4.933V21","key":"1ufz1j"}],["circle",{"cx":"12","cy":"9","r":"2","key":"1092wv"}]] },
  { id: 'microscope', label: 'Microscope', category: 'education', node: [["path",{"d":"M6 18h8","key":"1borvv"}],["path",{"d":"M3 22h18","key":"8prr45"}],["path",{"d":"M14 22a7 7 0 1 0 0-14h-1","key":"1jwaiy"}],["path",{"d":"M9 14h2","key":"197e7h"}],["path",{"d":"M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z","key":"1bmzmy"}],["path",{"d":"M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3","key":"1drr47"}]] },
  { id: 'cpu', label: 'Cpu', category: 'tech', node: [["path",{"d":"M12 20v2","key":"1lh1kg"}],["path",{"d":"M12 2v2","key":"tus03m"}],["path",{"d":"M17 20v2","key":"1rnc9c"}],["path",{"d":"M17 2v2","key":"11trls"}],["path",{"d":"M2 12h2","key":"1t8f8n"}],["path",{"d":"M2 17h2","key":"7oei6x"}],["path",{"d":"M2 7h2","key":"asdhe0"}],["path",{"d":"M20 12h2","key":"1q8mjw"}],["path",{"d":"M20 17h2","key":"1fpfkl"}],["path",{"d":"M20 7h2","key":"1o8tra"}],["path",{"d":"M7 20v2","key":"4gnj0m"}],["path",{"d":"M7 2v2","key":"1i4yhu"}],["rect",{"x":"4","y":"4","width":"16","height":"16","rx":"2","key":"1vbyd7"}],["rect",{"x":"8","y":"8","width":"8","height":"8","rx":"1","key":"z9xiuo"}]] },
  { id: 'code', label: 'Code', category: 'tech', node: [["path",{"d":"m16 18 6-6-6-6","key":"eg8j8"}],["path",{"d":"m8 6-6 6 6 6","key":"ppft3o"}]] },
  { id: 'database', label: 'Database', category: 'tech', node: [["ellipse",{"cx":"12","cy":"5","rx":"9","ry":"3","key":"msslwz"}],["path",{"d":"M3 5V19A9 3 0 0 0 21 19V5","key":"1wlel7"}],["path",{"d":"M3 12A9 3 0 0 0 21 12","key":"mv7ke4"}]] },
  { id: 'server', label: 'Server', category: 'tech', node: [["rect",{"width":"20","height":"8","x":"2","y":"2","rx":"2","ry":"2","key":"ngkwjq"}],["rect",{"width":"20","height":"8","x":"2","y":"14","rx":"2","ry":"2","key":"iecqi9"}],["line",{"x1":"6","x2":"6.01","y1":"6","y2":"6","key":"16zg32"}],["line",{"x1":"6","x2":"6.01","y1":"18","y2":"18","key":"nzw8ys"}]] },
  { id: 'smartphone', label: 'Smartphone', category: 'tech', node: [["rect",{"x":"6","y":"2","width":"12","height":"20","rx":"2","ry":"2","key":"681lq1"}],["path",{"d":"M12 18h.01","key":"mhygvu"}]] },
  { id: 'monitor', label: 'Monitor', category: 'tech', node: [["rect",{"width":"20","height":"14","x":"2","y":"3","rx":"2","key":"48i651"}],["line",{"x1":"8","x2":"16","y1":"21","y2":"21","key":"1svkeh"}],["line",{"x1":"12","x2":"12","y1":"17","y2":"21","key":"vw1qmm"}]] },
  { id: 'wifi', label: 'Wifi', category: 'tech', node: [["path",{"d":"M12 20h.01","key":"zekei9"}],["path",{"d":"M2 8.82a15 15 0 0 1 20 0","key":"dnpr2z"}],["path",{"d":"M5 12.859a10 10 0 0 1 14 0","key":"1x1e6c"}],["path",{"d":"M8.5 16.429a5 5 0 0 1 7 0","key":"1bycff"}]] },
  { id: 'cloud', label: 'Cloud', category: 'tech', node: [["path",{"d":"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z","key":"p7xjir"}]] },
  { id: 'lock', label: 'Lock', category: 'tech', node: [["rect",{"width":"18","height":"11","x":"3","y":"11","rx":"2","ry":"2","key":"1w4ew1"}],["path",{"d":"M7 11V7a5 5 0 0 1 10 0v4","key":"fwvmzm"}]] },
  { id: 'terminal', label: 'Terminal', category: 'tech', node: [["path",{"d":"M12 19h8","key":"baeox8"}],["path",{"d":"m4 17 6-6-6-6","key":"1yngyt"}]] },
  { id: 'git-branch', label: 'GitBranch', category: 'tech', node: [["path",{"d":"M15 6a9 9 0 0 0-9 9V3","key":"1cii5b"}],["circle",{"cx":"18","cy":"6","r":"3","key":"1h7g24"}],["circle",{"cx":"6","cy":"18","r":"3","key":"fqmcym"}]] },
  { id: 'bug', label: 'Bug', category: 'tech', node: [["path",{"d":"M12 20v-9","key":"1qisl0"}],["path",{"d":"M14 7a4 4 0 0 1 4 4v3a6 6 0 0 1-12 0v-3a4 4 0 0 1 4-4z","key":"uouzyp"}],["path",{"d":"M14.12 3.88 16 2","key":"qol33r"}],["path",{"d":"M21 21a4 4 0 0 0-3.81-4","key":"1b0z45"}],["path",{"d":"M21 5a4 4 0 0 1-3.55 3.97","key":"5cxbf6"}],["path",{"d":"M22 13h-4","key":"1jl80f"}],["path",{"d":"M3 21a4 4 0 0 1 3.81-4","key":"1fjd4g"}],["path",{"d":"M3 5a4 4 0 0 0 3.55 3.97","key":"1d7oge"}],["path",{"d":"M6 13H2","key":"82j7cp"}],["path",{"d":"m8 2 1.88 1.88","key":"fmnt4t"}],["path",{"d":"M9 7.13V6a3 3 0 1 1 6 0v1.13","key":"1vgav8"}]] },
  { id: 'hard-drive', label: 'HardDrive', category: 'tech', node: [["path",{"d":"M10 16h.01","key":"1bzywj"}],["path",{"d":"M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z","key":"18tbho"}],["path",{"d":"M21.946 12.013H2.054","key":"zqlbp7"}],["path",{"d":"M6 16h.01","key":"1pmjb7"}]] },
  { id: 'rocket', label: 'Rocket', category: 'tech', node: [["path",{"d":"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5","key":"qeys4"}],["path",{"d":"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09","key":"u4xsad"}],["path",{"d":"M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z","key":"676m9"}],["path",{"d":"M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05","key":"92ym6u"}]] },
  { id: 'arrow-right', label: 'ArrowRight', category: 'arrows', node: [["path",{"d":"M5 12h14","key":"1ays0h"}],["path",{"d":"m12 5 7 7-7 7","key":"xquz4c"}]] },
  { id: 'arrow-left', label: 'ArrowLeft', category: 'arrows', node: [["path",{"d":"m12 19-7-7 7-7","key":"1l729n"}],["path",{"d":"M19 12H5","key":"x3x0zl"}]] },
  { id: 'arrow-up', label: 'ArrowUp', category: 'arrows', node: [["path",{"d":"m5 12 7-7 7 7","key":"hav0vg"}],["path",{"d":"M12 19V5","key":"x0mq9r"}]] },
  { id: 'arrow-down', label: 'ArrowDown', category: 'arrows', node: [["path",{"d":"M12 5v14","key":"s699le"}],["path",{"d":"m19 12-7 7-7-7","key":"1idqje"}]] },
  { id: 'move-right', label: 'MoveRight', category: 'arrows', node: [["path",{"d":"M18 8L22 12L18 16","key":"1r0oui"}],["path",{"d":"M2 12H22","key":"1m8cig"}]] },
  { id: 'refresh-cw', label: 'RefreshCw', category: 'arrows', node: [["path",{"d":"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8","key":"v9h5vc"}],["path",{"d":"M21 3v5h-5","key":"1q7to0"}],["path",{"d":"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16","key":"3uifl3"}],["path",{"d":"M8 16H3v5","key":"1cv678"}]] },
  { id: 'corner-down-right', label: 'CornerDownRight', category: 'arrows', node: [["path",{"d":"m15 10 5 5-5 5","key":"qqa56n"}],["path",{"d":"M4 4v7a4 4 0 0 0 4 4h12","key":"z08zvw"}]] },
  { id: 'repeat', label: 'Repeat', category: 'arrows', node: [["path",{"d":"m17 2 4 4-4 4","key":"nntrym"}],["path",{"d":"M3 11v-1a4 4 0 0 1 4-4h14","key":"84bu3i"}],["path",{"d":"m7 22-4-4 4-4","key":"1wqhfi"}],["path",{"d":"M21 13v1a4 4 0 0 1-4 4H3","key":"1rx37r"}]] },
  { id: 'shuffle', label: 'Shuffle', category: 'arrows', node: [["path",{"d":"m18 14 4 4-4 4","key":"10pe0f"}],["path",{"d":"m18 2 4 4-4 4","key":"pucp1d"}],["path",{"d":"M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22","key":"1ailkh"}],["path",{"d":"M2 6h1.972a4 4 0 0 1 3.6 2.2","key":"km57vx"}],["path",{"d":"M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45","key":"os18l9"}]] },
  { id: 'undo-2', label: 'Undo2', category: 'arrows', node: [["path",{"d":"M9 14 4 9l5-5","key":"102s5s"}],["path",{"d":"M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11","key":"f3b9sd"}]] },
  { id: 'circle-check', label: 'CircleCheck', category: 'status', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["path",{"d":"m16 9-5.5 5.5L8 12","key":"xofnsj"}]] },
  { id: 'circle-x', label: 'CircleX', category: 'status', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["path",{"d":"m15 9-6 6","key":"1uzhvr"}],["path",{"d":"m9 9 6 6","key":"z0biqf"}]] },
  { id: 'triangle-alert', label: 'TriangleAlert', category: 'status', node: [["path",{"d":"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3","key":"wmoenq"}],["path",{"d":"M12 9v4","key":"juzpu7"}],["path",{"d":"M12 17h.01","key":"p32p05"}]] },
  { id: 'info', label: 'Info', category: 'status', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["path",{"d":"M12 16v-4","key":"1dtifu"}],["path",{"d":"M12 8h.01","key":"e9boi3"}]] },
  { id: 'circle-help', label: 'CircleHelp', category: 'status', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["path",{"d":"M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5","key":"1awbb0"}],["path",{"d":"M12 17h.01","key":"p32p05"}]] },
  { id: 'star', label: 'Star', category: 'status', node: [["path",{"d":"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z","key":"r04s7s"}]] },
  { id: 'heart', label: 'Heart', category: 'status', node: [["path",{"d":"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5","key":"mvr1a0"}]] },
  { id: 'flag', label: 'Flag', category: 'status', node: [["path",{"d":"M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528","key":"1jaruq"}]] },
  { id: 'bell', label: 'Bell', category: 'status', node: [["path",{"d":"M10.268 21a2 2 0 0 0 3.464 0","key":"vwvbt9"}],["path",{"d":"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326","key":"11g9vi"}]] },
  { id: 'zap', label: 'Zap', category: 'status', node: [["path",{"d":"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z","key":"1v7up4"}]] },
  { id: 'clock', label: 'Clock', category: 'status', node: [["circle",{"cx":"12","cy":"12","r":"10","key":"1mglay"}],["path",{"d":"M12 6v6l4 2","key":"mmk7yg"}]] },
  { id: 'shield-check', label: 'ShieldCheck', category: 'status', node: [["path",{"d":"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z","key":"oel41y"}],["path",{"d":"m9 12 2 2 4-4","key":"dzmm74"}]] },
  { id: 'wallet', label: 'Wallet', category: 'business', node: [["path",{"d":"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"}],["path",{"d":"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"}]] },
  { id: 'megaphone', label: 'Megaphone', category: 'business', node: [["path",{"d":"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"}],["path",{"d":"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14"}],["path",{"d":"M8 6v8"}]] },
  { id: 'package', label: 'Package', category: 'business', node: [["path",{"d":"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"}],["path",{"d":"M12 22V12"}],["polyline",{"points":"3.29 7 12 12 20.71 7"}],["path",{"d":"m7.5 4.27 9 5.15"}]] },
  { id: 'percent', label: 'Percent', category: 'business', node: [["line",{"x1":"19","x2":"5","y1":"5","y2":"19"}],["circle",{"cx":"6.5","cy":"6.5","r":"2.5"}],["circle",{"cx":"17.5","cy":"17.5","r":"2.5"}]] },
  { id: 'brain', label: 'Brain', category: 'education', node: [["path",{"d":"M12 18V5"}],["path",{"d":"M15 13a4.17 4.17 0 01-3-4 4.17 4.17 0 01-3 4"}],["path",{"d":"M17.707 6.294A3 3 0 1012 5a3 3 0 10-5.707 1.294"}],["path",{"d":"M17.996 5.125a4 4 0 012.526 5.77"}],["path",{"d":"M18 18a4 4 0 002-7.465"}],["path",{"d":"M19.967 17.482a4 4 0 11-7.967.517 4 4 0 11-7.967-.517"}],["path",{"d":"M6 18a4 4 0 01-2-7.465"}],["path",{"d":"M6.004 5.125a4 4 0 00-2.526 5.77"}]] },
  { id: 'atom', label: 'Atom', category: 'education', node: [["circle",{"cx":"12","cy":"12","r":"1"}],["path",{"d":"M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"}],["path",{"d":"M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"}]] },
  { id: 'globe', label: 'Globe', category: 'tech', node: [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"}],["path",{"d":"M2 12h20"}]] },
  { id: 'printer', label: 'Printer', category: 'tech', node: [["path",{"d":"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"}],["path",{"d":"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"}],["rect",{"x":"6","y":"14","width":"12","height":"8","rx":"1"}]] },
  { id: 'keyboard', label: 'Keyboard', category: 'tech', node: [["path",{"d":"M10 8h.01"}],["path",{"d":"M12 12h.01"}],["path",{"d":"M14 8h.01"}],["path",{"d":"M16 12h.01"}],["path",{"d":"M18 8h.01"}],["path",{"d":"M6 8h.01"}],["path",{"d":"M7 16h10"}],["path",{"d":"M8 12h.01"}],["rect",{"width":"20","height":"16","x":"2","y":"4","rx":"2"}]] },
  { id: 'arrow-up-right', label: 'ArrowUpRight', category: 'arrows', node: [["path",{"d":"M7 7h10v10"}],["path",{"d":"M7 17 17 7"}]] },
  { id: 'corner-up-right', label: 'CornerUpRight', category: 'arrows', node: [["path",{"d":"m15 14 5-5-5-5"}],["path",{"d":"M4 20v-7a4 4 0 0 1 4-4h12"}]] },
  { id: 'flame', label: 'Flame', category: 'status', node: [["path",{"d":"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"}]] },
  { id: 'thumbs-up', label: 'ThumbsUp', category: 'status', node: [["path",{"d":"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"}],["path",{"d":"M7 10v12"}]] },
  { id: 'bookmark', label: 'Bookmark', category: 'status', node: [["path",{"d":"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"}]] },
  { id: 'eye', label: 'Eye', category: 'status', node: [["path",{"d":"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"}],["circle",{"cx":"12","cy":"12","r":"3"}]] },
  { id: 'trending-down', label: 'TrendingDown', category: 'status', node: [["path",{"d":"M16 17h6v-6"}],["path",{"d":"m22 17-8.5-8.5-5 5L2 7"}]] },
];

export const SLIDE_ICONS: SlideIcon[] = RAW;

export const ICON_BY_ID: Record<string, SlideIcon> = Object.fromEntries(
  SLIDE_ICONS.map((icon) => [icon.id, icon]),
);

export const ICON_CATEGORIES: Record<IconCategory, SlideIcon[]> = {
  business: [],
  education: [],
  tech: [],
  arrows: [],
  status: [],
};
SLIDE_ICONS.forEach((icon) => ICON_CATEGORIES[icon.category].push(icon));

const SVG_NS = 'http://www.w3.org/2000/svg';

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attrsToString(attrs: Record<string, string | number>): string {
  return Object.entries(attrs)
    .filter(([key]) => key !== 'key')
    .map(([key, value]) => `${key}="${escapeAttr(String(value))}"`)
    .join(' ');
}

export interface IconSvgOptions {
  size?: number;
  color?: string;
  strokeWidth?: number;
  background?: string;
  padding?: number;
}

/** Builds a standalone SVG document for the icon. */
export function iconToSvg(icon: SlideIcon, options: IconSvgOptions = {}): string {
  const size = options.size ?? 256;
  const color = options.color ?? '#0F172A';
  const strokeWidth = options.strokeWidth ?? 2;
  const padding = options.padding ?? 0;
  const background = options.background;
  const inner = size - padding * 2;
  const scale = inner / 24;
  const body = icon.node
    .map(([tag, attrs]) => `<${tag} ${attrsToString(attrs)} />`)
    .join('');
  const rect = background
    ? `<rect x="0" y="0" width="${size}" height="${size}" fill="${escapeAttr(background)}" rx="${Math.round(size * 0.18)}" />`
    : '';
  return [
    `<svg xmlns="${SVG_NS}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none">`,
    rect,
    `<g transform="translate(${padding} ${padding}) scale(${scale})" stroke="${escapeAttr(color)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" fill="none">`,
    body,
    `</g>`,
    `</svg>`,
  ].join('');
}

/** Data URI used by both the canvas exporter and the OOXML exporter. */
export function iconToSvgDataUri(icon: SlideIcon, options: IconSvgOptions = {}): string {
  const svg = iconToSvg(icon, options);
  if (typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(svg);
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return `data:image/svg+xml;base64,${btoa(binary)}`;
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function isIconId(value: string): boolean {
  return Object.prototype.hasOwnProperty.call(ICON_BY_ID, value);
}

/**
 * Rasterises the icon to a PNG data URI. PowerPoint and Google Slides
 * render raster images without any font or filter dependencies, so the
 * exported deck looks exactly like the canvas.
 */
export function iconToPngDataUri(icon: SlideIcon, options: IconSvgOptions = {}): Promise<string> {
  const size = options.size ?? 256;
  const svg = iconToSvg(icon, options);
  const svgUri = iconToSvgDataUri(icon, options);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is not available for icon export.'));
          return;
        }
        ctx.drawImage(image, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => {
      // Fall back to the raw SVG if rasterisation is unavailable.
      resolve(svgUri || `data:image/svg+xml,${encodeURIComponent(svg)}`);
    };
    image.src = svgUri;
  });
}
