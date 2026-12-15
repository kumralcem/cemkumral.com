// The smaller setting gives the counters more room and lightens the
// joins of the M, K and R. Keep the two angled terminals from Vector.
const linear = {
 C:'M92 25L80 32C74 19 63 12 49 12C28 12 14 28 14 50S28 88 49 88C64 88 75 81 81 68L93 74C85 92 69 102 49 102C21 102 0 80 0 50S21 -2 49 -2C69 -2 84 8 92 25Z',
 E:'M0 0H63L59 13H14V42H56V55H14V87H63V100H0Z',
 M:'M0 100V0H14L48 62L82 0H96V100H82V27L49 87H47L14 27V100Z',
 K:'M0 0H14V53L61 0H78L40 43L81 100H64L31 53L14 73V100H0Z',
 U:'M0 0H14V62C14 79 24 89 40 89S66 79 66 62V0H80V63C80 87 64 102 40 102S0 87 0 63Z',
 R:'M0 0H40C61 0 74 11 74 31C74 46 65 57 50 61L78 100H61L35 63H14V100H0ZM14 13V50H39C52 50 60 43 60 31C60 19 52 13 39 13Z',
 A:'M0 100L38 0H53L91 100H76L67 75H24L15 100ZM29 62H62L45.5 17Z',
 L:'M0 0H14V87H63L59 100H0Z'
};
function draw(glyphs,positions,width){
 const letters=[...'CEMKUMRAL'].map((char,i)=>
   `<path transform="translate(${positions[i]} 0)" d="${glyphs[char]}"/>`);
 return `<svg aria-hidden="true" focusable="false" viewBox="-1 -3 ${width+2} 106" fill="currentColor" fill-rule="evenodd">${letters.slice(0,3).join('')}<g fill="var(--surname)">${letters.slice(3).join('')}</g></svg>`;
}
export const nameplate=draw(linear,[0,108,187,331,420,519,634,716,820],883);
