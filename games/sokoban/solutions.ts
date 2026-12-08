// A shortest solution of every level (u d l r, one letter a step; found by a breadth-first
// solver over worker and crate positions, so each is exactly the level's par in levels.ts).
// Only the menu's live backdrop replays them; play never reads this file.
export const SOLUTIONS: string[] = [
  'rrr', // 1
  'urdru', // 2
  'ruuldrdl', // 3
  'rruruulld', // 4
  'rulruulddrdl', // 5
  'uurrudlluurd', // 6
  'luururrddlldlu', // 7
  'urdrruurrdlrdll', // 8
  'uldldrurduurdrdl', // 9
  'ruuullldduurrrddll', // 10
  'ulldlurrrurdrdllllrdrr', // 11
  'lllurrdlldrdrururuurdrdlrdll', // 12
  'rruulllrrrddlllluurrdurrddlll', // 13
  'ulldluuururdrddrruulllrdlluldd', // 14
  'rurrddddldruuuulllrdrdrddlldlluudr', // 15
  'dddddlluulluurrurdlllddrulurrurrdddl', // 16
  'ullulldrurdrrddlluurrruullullddldrrr', // 17
  'ulllurdrrruruulllddrdllrrrrullrruullldd', // 18
  'rrruulllldurrrrddddllllluurrrrllluurrrrddllu', // 19
  'ululldrddrrrdrruluuddllldluuuruldrrrurdddldr', // 20
];
