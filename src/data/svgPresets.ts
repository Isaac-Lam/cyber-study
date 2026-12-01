import type { SubjectId } from '../types/study';

export interface SvgPresetMeta {
  readonly id: string;
  readonly subject: SubjectId;
  readonly label: string;
  readonly description: string;
  readonly svg: string;
}

const MATH_CLOCK_3_15 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" fill="none">
  <rect x="8" y="8" width="224" height="184" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="120" cy="96" r="68" fill="#FFFFFF" stroke="#1E2220" stroke-width="2.5"/>
  <circle cx="120" cy="96" r="60" stroke="#DFD9CE" stroke-width="1"/>
  <text x="120" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">12</text>
  <text x="168" y="101" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">3</text>
  <text x="120" y="152" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">6</text>
  <text x="72" y="101" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">9</text>
  <line x1="120" y1="96" x2="150" y2="104" stroke="#C84B31" stroke-width="4" stroke-linecap="round"/>
  <line x1="120" y1="96" x2="170" y2="96" stroke="#2A5C45" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="120" cy="96" r="4" fill="#1E2220"/>
  <text x="120" y="182" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">3 时 15 分 (3:15)</text>
</svg>`;

const MATH_CLOCK_8_30 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" fill="none">
  <rect x="8" y="8" width="224" height="184" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="120" cy="96" r="68" fill="#FFFFFF" stroke="#1E2220" stroke-width="2.5"/>
  <circle cx="120" cy="96" r="60" stroke="#DFD9CE" stroke-width="1"/>
  <text x="120" y="48" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">12</text>
  <text x="168" y="101" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">3</text>
  <text x="120" y="152" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">6</text>
  <text x="72" y="101" text-anchor="middle" font-size="13" font-weight="700" fill="#1E2220" font-family="monospace">9</text>
  <line x1="120" y1="96" x2="88" y2="105" stroke="#C84B31" stroke-width="4" stroke-linecap="round"/>
  <line x1="120" y1="96" x2="120" y2="146" stroke="#2A5C45" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="120" cy="96" r="4" fill="#1E2220"/>
  <text x="120" y="182" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">8 时 30 分 (8:30)</text>
</svg>`;

const MATH_RECT_8X5 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <rect x="60" y="42" width="144" height="90" fill="#EAF2ED" stroke="#2A5C45" stroke-width="2.5"/>
  <polyline points="60,120 72,120 72,132" stroke="#2A5C45" stroke-width="1.5" fill="none"/>
  <text x="132" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="#C84B31">长 = 8 cm</text>
  <text x="234" y="92" text-anchor="middle" font-size="13" font-weight="700" fill="#C84B31">宽 = 5 cm</text>
  <text x="132" y="92" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">长方形</text>
</svg>`;

const MATH_SQUARE_6 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 190" fill="none">
  <rect x="8" y="8" width="224" height="174" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <rect x="68" y="36" width="104" height="104" fill="#FBF3CE" stroke="#2A5C45" stroke-width="2.5"/>
  <polyline points="68,128 80,128 80,140" stroke="#2A5C45" stroke-width="1.5" fill="none"/>
  <text x="120" y="28" text-anchor="middle" font-size="13" font-weight="700" fill="#C84B31">边长 = 6 cm</text>
  <text x="198" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="#C84B31">6 cm</text>
  <text x="120" y="92" text-anchor="middle" font-size="12" font-weight="600" fill="#1E2220">正方形</text>
</svg>`;

const MATH_FRACTION_3_4 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 190" fill="none">
  <rect x="8" y="8" width="224" height="174" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="120" cy="88" r="56" fill="#FFFFFF" stroke="#1E2220" stroke-width="2"/>
  <path d="M120 88 L120 32 A56 56 0 1 1 64 88 Z" fill="#2A5C45" fill-opacity="0.75" stroke="#1E2220" stroke-width="1.5"/>
  <line x1="120" y1="32" x2="120" y2="144" stroke="#1E2220" stroke-width="1.5"/>
  <line x1="64" y1="88" x2="176" y2="88" stroke="#1E2220" stroke-width="1.5"/>
  <text x="120" y="166" text-anchor="middle" font-size="12" font-weight="700" fill="#2A5C45">平均分 4 份，涂色 3 份 (3/4)</text>
</svg>`;

const MATH_NUMBERLINE_0_10 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 130" fill="none">
  <rect x="8" y="8" width="304" height="114" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <line x1="26" y1="68" x2="294" y2="68" stroke="#1E2220" stroke-width="2"/>
  <polygon points="294,63 304,68 294,73" fill="#1E2220"/>
  <g stroke="#1E2220" stroke-width="1.5" font-size="11" font-family="monospace" fill="#1E2220" text-anchor="middle">
    <line x1="34" y1="60" x2="34" y2="76"/><text x="34" y="92" stroke="none">0</text>
    <line x1="59" y1="60" x2="59" y2="76"/><text x="59" y="92" stroke="none">1</text>
    <line x1="84" y1="60" x2="84" y2="76"/><text x="84" y="92" stroke="none">2</text>
    <line x1="109" y1="60" x2="109" y2="76"/><text x="109" y="92" stroke="none">3</text>
    <line x1="134" y1="60" x2="134" y2="76"/><text x="134" y="92" stroke="none">4</text>
    <line x1="159" y1="60" x2="159" y2="76"/><text x="159" y="92" stroke="none">5</text>
    <line x1="184" y1="60" x2="184" y2="76"/><text x="184" y="92" stroke="none">6</text>
    <line x1="209" y1="60" x2="209" y2="76"/><text x="209" y="92" stroke="none">7</text>
    <line x1="234" y1="60" x2="234" y2="76"/><text x="234" y="92" stroke="none">8</text>
    <line x1="259" y1="60" x2="259" y2="76"/><text x="259" y="92" stroke="none">9</text>
    <line x1="284" y1="60" x2="284" y2="76"/><text x="284" y="92" stroke="none">10</text>
  </g>
  <path d="M84 56 Q121 26 159 56" stroke="#C84B31" stroke-width="2" stroke-dasharray="4 2" fill="none"/>
  <circle cx="84" cy="68" r="4" fill="#2A5C45"/>
  <circle cx="159" cy="68" r="4" fill="#C84B31"/>
  <text x="121" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="#C84B31">+3</text>
</svg>`;

const MATH_ROUTE_SCHOOL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160" fill="none">
  <rect x="8" y="8" width="304" height="144" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <line x1="48" y1="90" x2="160" y2="54" stroke="#2A5C45" stroke-width="3"/>
  <line x1="160" y1="54" x2="270" y2="94" stroke="#C84B31" stroke-width="3"/>
  <rect x="26" y="76" width="44" height="32" rx="4" fill="#FFFFFF" stroke="#1E2220" stroke-width="1.5"/>
  <text x="48" y="96" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">家</text>
  <rect x="132" y="34" width="56" height="30" rx="4" fill="#FBF3CE" stroke="#1E2220" stroke-width="1.5"/>
  <text x="160" y="53" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">书店</text>
  <rect x="246" y="76" width="48" height="32" rx="4" fill="#EAF2ED" stroke="#2A5C45" stroke-width="1.5"/>
  <text x="270" y="96" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">学校</text>
  <text x="98" y="62" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">320 m</text>
  <text x="220" y="64" text-anchor="middle" font-size="11" font-weight="700" fill="#C84B31">480 m</text>
  <text x="160" y="134" text-anchor="middle" font-size="11" fill="#6B6A65">上学路线示意图</text>
</svg>`;

const MATH_TRIANGLE_ANGLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 190" fill="none">
  <rect x="8" y="8" width="244" height="174" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <polygon points="130,36 52,148 208,148" fill="#EAF2ED" stroke="#2A5C45" stroke-width="2.5" stroke-linejoin="round"/>
  <text x="130" y="68" text-anchor="middle" font-size="12" font-weight="700" fill="#C84B31">?°</text>
  <text x="76" y="138" text-anchor="middle" font-size="12" font-weight="700" fill="#1E2220">60°</text>
  <text x="184" y="138" text-anchor="middle" font-size="12" font-weight="700" fill="#1E2220">50°</text>
  <text x="130" y="170" text-anchor="middle" font-size="11" fill="#6B6A65">三角形内角和 180°</text>
</svg>`;

const CN_SPRING_PARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <path d="M16 132 Q140 108 264 132 L264 164 L16 164 Z" fill="#EAF2ED"/>
  <circle cx="222" cy="44" r="18" fill="#F7E396" stroke="#C84B31" stroke-width="1.5"/>
  <path d="M56 44 Q74 80 68 124" stroke="#2A5C45" stroke-width="3" stroke-linecap="round"/>
  <path d="M78 48 Q92 84 88 122" stroke="#2A5C45" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="152" cy="112" r="10" fill="#FCECE8" stroke="#C84B31" stroke-width="1.5"/>
  <circle cx="182" cy="118" r="9" fill="#F7E396" stroke="#C84B31" stroke-width="1.5"/>
  <path d="M132 54 Q138 48 144 54 Q150 48 156 54" stroke="#1E2220" stroke-width="1.5" fill="none"/>
  <text x="140" y="152" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">春风拂柳 · 公园赏花</text>
</svg>`;

const CN_POEM_BOAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <path d="M24 108 L76 48 L128 108 Z" fill="#DFD9CE" fill-opacity="0.5" stroke="#6B6A65" stroke-width="1.5"/>
  <path d="M104 108 L166 40 L232 108 Z" fill="#EAF2ED" stroke="#2A5C45" stroke-width="1.5"/>
  <path d="M20 124 Q80 116 140 124 T260 124" stroke="#2A5C45" stroke-width="2" fill="none"/>
  <path d="M96 116 L176 116 L162 132 L110 132 Z" fill="#FBF3CE" stroke="#1E2220" stroke-width="1.5"/>
  <line x1="136" y1="84" x2="136" y2="116" stroke="#1E2220" stroke-width="1.5"/>
  <polygon points="136,84 162,106 136,108" fill="#FFFFFF" stroke="#C84B31" stroke-width="1.5"/>
  <text x="140" y="156" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">青山绿水 · 轻舟远行</text>
</svg>`;

const CN_LIBRARY_READ = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <rect x="44" y="34" width="192" height="86" rx="4" fill="#FFFFFF" stroke="#1E2220" stroke-width="1.5"/>
  <line x1="44" y1="76" x2="236" y2="76" stroke="#DFD9CE" stroke-width="2"/>
  <rect x="58" y="42" width="16" height="30" fill="#2A5C45" rx="2"/>
  <rect x="78" y="46" width="14" height="26" fill="#C84B31" rx="2"/>
  <rect x="96" y="40" width="18" height="32" fill="#F7E396" stroke="#1E2220" stroke-width="1" rx="2"/>
  <path d="M92 136 Q116 126 140 136 Q164 126 188 136 L188 152 Q164 142 140 152 Q116 142 92 152 Z" fill="#FFFFFF" stroke="#1E2220" stroke-width="1.5"/>
  <line x1="140" y1="136" x2="140" y2="152" stroke="#1E2220" stroke-width="1.5"/>
  <text x="140" y="106" text-anchor="middle" font-size="12" font-weight="600" fill="#2A5C45">安静阅览 · 书香伴成长</text>
</svg>`;

const CN_AUTUMN_HARVEST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <path d="M16 124 Q140 104 264 124 L264 164 L16 164 Z" fill="#FBF3CE"/>
  <circle cx="88" cy="74" r="32" fill="#FCECE8" stroke="#C84B31" stroke-width="1.5"/>
  <line x1="88" y1="90" x2="88" y2="132" stroke="#1E2220" stroke-width="3"/>
  <path d="M160 124 Q174 88 192 84" stroke="#C84B31" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M190 124 Q204 88 222 84" stroke="#C84B31" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="192" cy="84" rx="8" ry="4" fill="#F7E396" stroke="#C84B31" stroke-width="1.2"/>
  <ellipse cx="222" cy="84" rx="8" ry="4" fill="#F7E396" stroke="#C84B31" stroke-width="1.2"/>
  <text x="140" y="150" text-anchor="middle" font-size="12" font-weight="600" fill="#C84B31">金秋丰收 · 枫红稻黄</text>
</svg>`;

const EN_WEATHER_SUNNY = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 170" fill="none">
  <rect x="8" y="8" width="244" height="154" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="92" cy="76" r="28" fill="#F7E396" stroke="#C84B31" stroke-width="2"/>
  <g stroke="#C84B31" stroke-width="2" stroke-linecap="round">
    <line x1="92" y1="34" x2="92" y2="42"/><line x1="92" y1="110" x2="92" y2="118"/>
    <line x1="50" y1="76" x2="58" y2="76"/><line x1="126" y1="76" x2="134" y2="76"/>
  </g>
  <path d="M142 104 H204 A16 16 0 0 0 202 74 A22 22 0 0 0 160 68 A18 18 0 0 0 142 104 Z" fill="#FFFFFF" stroke="#2A5C45" stroke-width="2"/>
  <text x="130" y="144" text-anchor="middle" font-size="13" font-weight="700" fill="#2A5C45" font-family="sans-serif">Sunny &amp; Warm · 26°C</text>
</svg>`;

const EN_FRUIT_BASKET = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 170" fill="none">
  <rect x="8" y="8" width="244" height="154" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="96" cy="74" r="18" fill="#FCECE8" stroke="#C84B31" stroke-width="2"/>
  <circle cx="132" cy="72" r="18" fill="#F7E396" stroke="#C84B31" stroke-width="2"/>
  <circle cx="168" cy="76" r="17" fill="#EAF2ED" stroke="#2A5C45" stroke-width="2"/>
  <path d="M68 88 H192 L176 126 H84 Z" fill="#FBF3CE" stroke="#1E2220" stroke-width="2" stroke-linejoin="round"/>
  <text x="130" y="148" text-anchor="middle" font-size="12" font-weight="700" fill="#1E2220">Apples, Oranges &amp; Pears</text>
</svg>`;

const EN_ZOO_ANIMALS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 170" fill="none">
  <rect x="8" y="8" width="264" height="154" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="88" cy="82" r="28" fill="#FFFFFF" stroke="#1E2220" stroke-width="2"/>
  <circle cx="68" cy="60" r="9" fill="#1E2220"/><circle cx="108" cy="60" r="9" fill="#1E2220"/>
  <circle cx="78" cy="78" r="5" fill="#1E2220"/><circle cx="98" cy="78" r="5" fill="#1E2220"/>
  <rect x="166" y="48" width="16" height="58" rx="6" fill="#F7E396" stroke="#C84B31" stroke-width="1.5"/>
  <circle cx="174" cy="46" r="12" fill="#F7E396" stroke="#C84B31" stroke-width="1.5"/>
  <rect x="158" y="96" width="44" height="24" rx="8" fill="#F7E396" stroke="#C84B31" stroke-width="1.5"/>
  <text x="88" y="140" text-anchor="middle" font-size="12" font-weight="700" fill="#1E2220">Panda</text>
  <text x="180" y="140" text-anchor="middle" font-size="12" font-weight="700" fill="#C84B31">Giraffe</text>
</svg>`;

const EN_CLASSROOM_DESK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 170" fill="none">
  <rect x="8" y="8" width="244" height="154" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <rect x="52" y="76" width="156" height="14" rx="3" fill="#FBF3CE" stroke="#1E2220" stroke-width="2"/>
  <line x1="68" y1="90" x2="68" y2="130" stroke="#1E2220" stroke-width="3"/>
  <line x1="192" y1="90" x2="192" y2="130" stroke="#1E2220" stroke-width="3"/>
  <rect x="82" y="54" width="42" height="22" rx="2" fill="#EAF2ED" stroke="#2A5C45" stroke-width="1.5"/>
  <text x="103" y="69" text-anchor="middle" font-size="10" font-weight="700" fill="#2A5C45">Book</text>
  <rect x="148" y="64" width="38" height="8" rx="2" fill="#FCECE8" stroke="#C84B31" stroke-width="1.5"/>
  <text x="130" y="148" text-anchor="middle" font-size="12" font-weight="700" fill="#1E2220">Book &amp; Pencil on the Desk</text>
</svg>`;

const PHY_CIRCUIT_SERIES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <rect x="52" y="42" width="176" height="92" rx="4" stroke="#1E2220" stroke-width="2" fill="none"/>
  <rect x="44" y="76" width="16" height="24" fill="#FAF7F0"/>
  <line x1="42" y1="82" x2="62" y2="82" stroke="#C84B31" stroke-width="3"/>
  <line x1="47" y1="92" x2="57" y2="92" stroke="#1E2220" stroke-width="2.5"/>
  <rect x="116" y="32" width="48" height="20" fill="#FAF7F0"/>
  <line x1="120" y1="42" x2="132" y2="42" stroke="#1E2220" stroke-width="2"/>
  <line x1="132" y1="42" x2="150" y2="32" stroke="#C84B31" stroke-width="2.5"/>
  <circle cx="152" cy="42" r="2.5" fill="#1E2220"/>
  <circle cx="110" cy="134" r="14" fill="#FBF3CE" stroke="#2A5C45" stroke-width="2"/>
  <line x1="101" y1="125" x2="119" y2="143" stroke="#2A5C45" stroke-width="1.8"/>
  <line x1="119" y1="125" x2="101" y2="143" stroke="#2A5C45" stroke-width="1.8"/>
  <circle cx="176" cy="134" r="14" fill="#FBF3CE" stroke="#2A5C45" stroke-width="2"/>
  <line x1="167" y1="125" x2="185" y2="143" stroke="#2A5C45" stroke-width="1.8"/>
  <line x1="185" y1="125" x2="167" y2="143" stroke="#2A5C45" stroke-width="1.8"/>
  <text x="140" y="25" text-anchor="middle" font-size="11" font-weight="700" fill="#C84B31">开关 S</text>
  <text x="110" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">L1</text>
  <text x="176" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">L2</text>
  <text x="32" y="92" text-anchor="end" font-size="11" font-weight="700" fill="#1E2220">电源</text>
</svg>`;

const BIO_PLANT_CELL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180" fill="none">
  <rect x="8" y="8" width="264" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <polygon points="64,40 216,40 236,90 216,140 64,140 44,90" fill="#EAF2ED" stroke="#2A5C45" stroke-width="3"/>
  <polygon points="70,47 210,47 228,90 210,133 70,133 52,90" fill="#FFFFFF" stroke="#2A5C45" stroke-width="1.2" stroke-dasharray="3 2"/>
  <ellipse cx="122" cy="90" rx="44" ry="26" fill="#E6F2EC" stroke="#2A5C45" stroke-width="1.5"/>
  <circle cx="182" cy="84" r="18" fill="#FCECE8" stroke="#C84B31" stroke-width="2"/>
  <ellipse cx="96" cy="64" rx="10" ry="5" fill="#2E7D5B"/>
  <ellipse cx="164" cy="116" rx="10" ry="5" fill="#2E7D5B"/>
  <text x="122" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">液泡</text>
  <text x="182" y="88" text-anchor="middle" font-size="11" font-weight="700" fill="#C84B31">细胞核</text>
  <text x="140" y="160" text-anchor="middle" font-size="11" font-weight="600" fill="#1E2220">植物细胞结构：细胞壁 · 液泡 · 细胞核 · 叶绿体</text>
</svg>`;

const CHEM_LAB_FLASK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 180" fill="none">
  <rect x="8" y="8" width="244" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <path d="M114 34 H146 V64 L182 132 A8 8 0 0 1 175 144 H85 A8 8 0 0 1 78 132 L114 64 Z" fill="#FFFFFF" stroke="#1E2220" stroke-width="2.2"/>
  <path d="M90 112 H170 L180 132 A6 6 0 0 1 174 141 H86 A6 6 0 0 1 80 132 Z" fill="#EAF2ED" stroke="#2A5C45" stroke-width="1.5"/>
  <circle cx="116" cy="126" r="3" fill="#2A5C45"/><circle cx="136" cy="118" r="2.5" fill="#2A5C45"/><circle cx="148" cy="129" r="3.5" fill="#C84B31"/>
  <path d="M124 34 V24 H194 V76" stroke="#C84B31" stroke-width="2" fill="none"/>
  <text x="130" y="162" text-anchor="middle" font-size="11" font-weight="700" fill="#2A5C45">锥形瓶气体发生装置示意图</text>
</svg>`;

const GEO_LATITUDE_ZONES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 180" fill="none">
  <rect x="8" y="8" width="244" height="164" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <circle cx="116" cy="88" r="58" fill="#EAF2ED" stroke="#1E2220" stroke-width="2"/>
  <line x1="58" y1="88" x2="174" y2="88" stroke="#C84B31" stroke-width="2"/>
  <line x1="64" y1="64" x2="168" y2="64" stroke="#2A5C45" stroke-width="1.5" stroke-dasharray="4 2"/>
  <line x1="64" y1="112" x2="168" y2="112" stroke="#2A5C45" stroke-width="1.5" stroke-dasharray="4 2"/>
  <line x1="88" y1="38" x2="144" y2="38" stroke="#6B6A65" stroke-width="1.2" stroke-dasharray="3 2"/>
  <line x1="88" y1="138" x2="144" y2="138" stroke="#6B6A65" stroke-width="1.2" stroke-dasharray="3 2"/>
  <text x="184" y="92" font-size="11" font-weight="700" fill="#C84B31">0° 赤道</text>
  <text x="184" y="68" font-size="10" font-weight="600" fill="#2A5C45">23.5°N</text>
  <text x="184" y="116" font-size="10" font-weight="600" fill="#2A5C45">23.5°S</text>
  <text x="130" y="164" text-anchor="middle" font-size="11" font-weight="600" fill="#1E2220">地球五带与重要纬线分布</text>
</svg>`;

const HIS_DYNASTY_TIMELINE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 150" fill="none">
  <rect x="8" y="8" width="304" height="134" rx="8" fill="#FAF7F0" stroke="#DFD9CE" stroke-width="1.5"/>
  <line x1="28" y1="78" x2="290" y2="78" stroke="#1E2220" stroke-width="2.5"/>
  <polygon points="290,73 300,78 290,83" fill="#1E2220"/>
  <circle cx="52" cy="78" r="5" fill="#C84B31"/><text x="52" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">秦</text><text x="52" y="100" text-anchor="middle" font-size="9" fill="#6B6A65">前221</text>
  <circle cx="106" cy="78" r="5" fill="#2A5C45"/><text x="106" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">汉</text><text x="106" y="100" text-anchor="middle" font-size="9" fill="#6B6A65">前202</text>
  <circle cx="160" cy="78" r="5" fill="#2A5C45"/><text x="160" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">唐</text><text x="160" y="100" text-anchor="middle" font-size="9" fill="#6B6A65">618</text>
  <circle cx="214" cy="78" r="5" fill="#2A5C45"/><text x="214" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">宋</text><text x="214" y="100" text-anchor="middle" font-size="9" fill="#6B6A65">960</text>
  <circle cx="268" cy="78" r="5" fill="#C84B31"/><text x="268" y="60" text-anchor="middle" font-size="11" font-weight="700" fill="#1E2220">明清</text><text x="268" y="100" text-anchor="middle" font-size="9" fill="#6B6A65">1368</text>
  <text x="160" y="126" text-anchor="middle" font-size="11" font-weight="600" fill="#2A5C45">中国古代主要朝代更替时间轴</text>
</svg>`;

export const ALL_SVG_PRESETS: readonly SvgPresetMeta[] = [
  { id: 'math-clock-3-15', subject: 'math', label: '钟面 3:15', description: '时针过3、分针指3的钟面示意图', svg: MATH_CLOCK_3_15 },
  { id: 'math-clock-8-30', subject: 'math', label: '钟面 8:30', description: '时针在8和9之间、分针指6的钟面', svg: MATH_CLOCK_8_30 },
  { id: 'math-rect-8x5', subject: 'math', label: '长方形 8×5', description: '标有长 8cm、宽 5cm 的长方形', svg: MATH_RECT_8X5 },
  { id: 'math-square-6', subject: 'math', label: '正方形 边长6', description: '标有边长 6cm 的正方形', svg: MATH_SQUARE_6 },
  { id: 'math-fraction-3-4', subject: 'math', label: '分数圆饼 3/4', description: '平均分4份涂色3份的分数圆', svg: MATH_FRACTION_3_4 },
  { id: 'math-numberline-0-10', subject: 'math', label: '数轴 0-10', description: '0到10数轴与跳跃箭头', svg: MATH_NUMBERLINE_0_10 },
  { id: 'math-route-school', subject: 'math', label: '上学路线图', description: '家→书店(320m)→学校(480m)路线图', svg: MATH_ROUTE_SCHOOL },
  { id: 'math-triangle-angle', subject: 'math', label: '三角形内角', description: '已知60°与50°求顶角的三角形', svg: MATH_TRIANGLE_ANGLE },
  { id: 'cn-spring-park', subject: 'chinese', label: '春日公园', description: '春风垂柳、暖阳花开公园场景', svg: CN_SPRING_PARK },
  { id: 'cn-poem-boat', subject: 'chinese', label: '山水轻舟', description: '青山绿水与帆船古诗意境图', svg: CN_POEM_BOAT },
  { id: 'cn-library-read', subject: 'chinese', label: '书香阅览室', description: '书架与摊开书本的阅读场景', svg: CN_LIBRARY_READ },
  { id: 'cn-autumn-harvest', subject: 'chinese', label: '金秋丰收', description: '红枫与金黄稻穗秋日丰收图', svg: CN_AUTUMN_HARVEST },
  { id: 'en-weather-sunny', subject: 'english', label: '晴暖天气', description: '太阳、白云与 26°C 天气图', svg: EN_WEATHER_SUNNY },
  { id: 'en-fruit-basket', subject: 'english', label: '水果篮', description: '苹果、橙子与梨的水果篮插画', svg: EN_FRUIT_BASKET },
  { id: 'en-zoo-animals', subject: 'english', label: '动物园', description: '大熊猫 Panda 与长颈鹿 Giraffe', svg: EN_ZOO_ANIMALS },
  { id: 'en-classroom-desk', subject: 'english', label: '课桌文具', description: '课桌上的书本 Book 与铅笔 Pencil', svg: EN_CLASSROOM_DESK },
  { id: 'phy-circuit-series', subject: 'physics', label: '串联电路图', description: '电源、开关 S 与灯泡 L1、L2 串联电路', svg: PHY_CIRCUIT_SERIES },
  { id: 'bio-plant-cell', subject: 'biology', label: '植物细胞', description: '细胞壁、液泡、细胞核与叶绿体结构图', svg: BIO_PLANT_CELL },
  { id: 'chem-lab-flask', subject: 'chemistry', label: '锥形瓶装置', description: '实验室气体发生锥形瓶与导管示意图', svg: CHEM_LAB_FLASK },
  { id: 'geo-latitude-zones', subject: 'geography', label: '地球五带纬线', description: '赤道与南北回归线、五带分布示意图', svg: GEO_LATITUDE_ZONES },
  { id: 'his-dynasty-timeline', subject: 'history', label: '朝代时间轴', description: '秦汉唐宋明清朝代更替时间轴', svg: HIS_DYNASTY_TIMELINE },
];

const SVG_PRESET_MAP = new Map<string, SvgPresetMeta>(
  ALL_SVG_PRESETS.map((preset) => [preset.id, preset])
);

export function getSvgPreset(id: string | undefined): SvgPresetMeta | undefined {
  if (!id) return undefined;
  return SVG_PRESET_MAP.get(id.trim());
}
