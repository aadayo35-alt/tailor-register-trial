import { S } from './sindhi';

// Slip wari tarteeb. Purane record me pocket khud-ba-khud bhari hoti thi,
// is liye sirf formVersion 2 wali value dikhate hain.
export const buildDetails = (c) => [
  [S.silai, S.silaiTypes[c.silai] || c.silai],
  [S.length, c.kameezLength],
  [S.sleeves, c.sleeves],
  [S.patti, c.patti],
  [S.buttonType, S.buttonTypes[c.buttonType] || c.buttonType],
  [S.chest, c.chest],
  [S.wekar, c.wekar],
  [S.collar, c.collar],
  [S.collarStyle, S.collarTypes[c.collarType] || c.collarType],
  [S.plate, c.plate],
  [S.mundo, c.mundo],
  [S.mori, c.mori],
  [S.cuff, c.cuff],
  [S.design, c.design],
  [S.kanto, c.kanto],
  [S.damanType, S.damanTypes[c.damanType] || c.damanType],
  [S.pocket, c.formVersion >= 2 ? S.pockets[c.pocketType] || c.pocketType : ''],
  [S.shalwar, c.shalwarLength],
  [S.pancha, c.pancha],
  [S.shalwarType, S.shalwarTypes[c.shalwarType] || c.shalwarType],
];
