import { S } from './sindhi';

// Details screen aur WhatsApp ke liye: dropdown ki English value -> Sindhi label.
// pocketType purane records me by-default 'Front + Side' save hoti thi (kisi ne chuni nahi),
// isliye sirf naye form (formVersion 2) wali value dikhate hain.
export const buildDetails = (c) => ({
  kameez: [
    [S.length, c.kameezLength],
    [S.chest, c.chest],
    [S.waist, c.waist],
    [S.shoulder, c.shoulder],
    [S.sleeves, c.sleeves],
    [S.patti, c.patti],
    [S.wekar, c.wekar],
    [S.collar, c.collar],
    [S.gherao, c.daman],
  ],
  style: [
    [S.plate, c.plate],
    [S.mundo, c.mundo],
    [S.mori, c.mori],
    [S.cuff, c.cuff],
    [S.design, c.design],
    [S.kanto, c.kanto],
    [S.collarStyle, S.collarTypes[c.collarType] || c.collarType],
    [S.damanType, S.damanTypes[c.damanType] || c.damanType],
    [S.pocket, c.formVersion >= 2 ? S.pockets[c.pocketType] || c.pocketType : ''],
  ],
  shalwar: [
    [S.length, c.shalwarLength],
    [S.pancha, c.pancha],
    [S.asan, c.asan],
    [S.thigh, c.thigh],
    [S.shalwarType, S.shalwarTypes[c.shalwarType] || c.shalwarType],
    [S.silai, S.silaiTypes[c.silai] || c.silai],
  ],
});
