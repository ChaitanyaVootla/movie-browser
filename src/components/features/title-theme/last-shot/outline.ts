/**
 * The still, traced by hand and from its own pixels. All numbers are pixels of the full-size
 * picture (2560 x 1440), so one set fits every screen. Only valid for PICTURE.
 */
export const PICTURE = "c6OLXfKAk5BKeR6broC8pYiCquX";
export const PIC_W = 2560;
export const PIC_H = 1440;

export type Pt = readonly [number, number];

/** Two people hand in hand: start point, then steps of one character per axis (code - 80). */
const PEOPLE: { from: Pt; steps: string } = {
  from: [1040, 388],
  steps:
    "AbJaNpTh\\jU^PVMSJPNRMPJVKYHWOTIXPTNRKPGXLPOTEYAOC]MQF\\LRPULUPYDhNgMhLVOZLTLQOhUTPhQhG[PTVQUVN`RUQrRRPcRSPjVaPbSSPTSSR]TTQXSSR]SSQ^SUP\\KXOVMSPULRMTOYNR" +
    "QVTS[PQMTNRRP\\SSP[TTSPUTnOWQUTkP[GZPWN\\[iPhPVMSPSSbPSMhPSMXNVHR-Q-SMOARNP;R?NJRNPBRNQHO1NNPCRNP2XEQESMSQRW[\\U[XWPXXVPR\\]PT\\]PRXWPjYSYJPHSMWPWIPLZGSPSM" +
    "PITKPMYGWPl8MIWJPKRMPBSLRPTSTZOWRSQYNURTPiPiNROVPcNROkKZO]NSPYNRPUNRPZM\\PfMbPqNRR`VQSSZPUTZRVUVPZYPTZVtPtPuPtPPHCQNNP<SMP5P4RNS>P>UEP?SKN5UKPCTMUHyPJL" +
    "OLRNZQWHNKUJRPPNJLPMNNRKMMRLTMIONNVIMEUJO:UKOKJIRLTPPLLMTIPKKFRNTSROOLKJPMRLOMRNUQQMJIVKRPSSQVSOPMKEJOMMOCWPHJOIRNKKNHPJRNTPPJSMMJQJJJOGRNTPQNNNQKJPKJ" +
    "RMSPTLPNMQIHPMWKQILOJULMPMRNWOQMKPLMPGMIMONTMNLQMKQJGUMMQJDGLSBMNNIRNN:PLNEQNNQFVJSPUJSOTGRNSPUKQJTKNGTKPLSKPFNGLML,MMOJKLO@EGCPMRKOFKFHLOMMOLKOOTSTMV" +
    "MSNPLUCQBNMRM]DPLUNUQwMVPVLUP\\SWO^NT\\\\XQWZYT\\_KXLPKLMRGNKRFPMTIPJLOVIVNPOMMOG[JTMPNTJTOXJTPYNTGYFUO`HXQ_LSPjLSPVD\\QTFVQYNRLPLMPnNROVLPIXLQPoLRHINKPGKK" +
    "JCLLJPNNQ@HKPEMIO;MIPEMKPHKHOFFHPLRMKIP:NNNELKOHJHNPLTIIMOMMPNABGNLLQMGIPNMMPJMMNRPSMQFHPNTLPDX%VBSDNCP2MAG?AE<K8R",
};

export function unpack(from: Pt, steps: string): Pt[] {
  const out: Pt[] = [from];
  let [x, y] = from;
  for (let i = 0; i + 1 < steps.length; i += 2) {
    x += steps.charCodeAt(i) - 80;
    y += steps.charCodeAt(i + 1) - 80;
    out.push([x, y]);
  }
  return out;
}

export const people = (): Pt[] => unpack(PEOPLE.from, PEOPLE.steps);

/** His knees between coat and window sill: they stand still with him, not with the city. */
export const KNEES: readonly (readonly Pt[])[] = [
  [[989, 1122], [989, 1196], [1046, 1196], [1048, 1180], [1053, 1165], [1056, 1150], [1055, 1122]],
  [[1066, 1122], [1072, 1140], [1076, 1160], [1080, 1178], [1084, 1196], [1142, 1196], [1139, 1178], [1138, 1122]],
];

/** The eight panes between the window bars (bar edges measured at half light, they lean a little). */
export const PANES: readonly (readonly Pt[])[] = [
  [[240, -20], [703, -20], [701.5, 218.7], [240, 220.4]],
  [[722, -20], [1271, -20], [1270.6, 218.3], [726.5, 218.4]],
  [[1289.2, -20], [1836, -20], [1829.8, 220.4], [1289.6, 218.5]],
  [[1851.8, -20], [2325, -20], [2325, 225.2], [1853.6, 221.2]],
  [[240, 244.8], [701.2, 243.4], [702.4, 1181], [240, 1181]],
  [[726.3, 243], [1270.2, 242.4], [1271.6, 1180.7], [728.7, 1181]],
  [[1289.6, 242.8], [1830.2, 244.6], [1832.4, 1180], [1292.2, 1180.6]],
  [[1854, 245.4], [2325, 249], [2325, 1181], [1855.6, 1181]],
];

/** The room's own things in front of the glass: chair and boxes, then desk and lamp. */
export const FURNITURE: readonly (readonly Pt[])[] = [
  // chair, then its arm rest (the hole in it is left out: two pieces)
  [[298, 1050], [316, 1000], [326, 968], [345, 946], [378, 935], [430, 927], [480, 924], [515, 924], [531, 930], [537, 942], [534, 985], [524, 1050], [512, 1090], [492, 1120], [470, 1140], [440, 1156], [410, 1163], [372, 1166], [372, 1185], [236, 1185], [190, 1150], [180, 1130], [186, 1108], [205, 1098], [270, 1100], [300, 1080], [308, 1056]],
  [[205, 1100], [208, 1062], [216, 1040], [232, 1028], [262, 1027], [298, 1036], [314, 1046], [308, 1058], [296, 1046], [262, 1037], [238, 1038], [222, 1048], [214, 1070], [216, 1100]],
  // boxes and cables along the sill
  [[546, 1144], [612, 1138], [615, 1104], [628, 1100], [757, 1098], [764, 1108], [766, 1178], [778, 1150], [802, 1148], [822, 1152], [824, 1174], [870, 1175], [900, 1177], [960, 1183], [960, 1190], [546, 1190]],
  [[230, 1165], [300, 1150], [372, 1160], [440, 1168], [546, 1172], [546, 1190], [230, 1190]],
  // desk, then the work lamp and its stand
  [[1872, 1058], [1882, 1047], [2230, 1046], [2560, 1046], [2560, 1440], [1892, 1440], [1874, 1240]],
  [[2296, 765], [2342, 727], [2362, 735], [2372, 732], [2392, 755], [2372, 765], [2374, 812], [2410, 814], [2440, 806], [2440, 1050], [2410, 1050], [2412, 828], [2340, 822], [2322, 812], [2300, 790]],
];

/** The low roof and wall across the street: in front of the towers, behind the glass. */
export const PODIUM: readonly Pt[] = [[200, 926], [930, 926], [1190, 894], [1420, 894], [1588, 958], [1640, 975], [1712, 1040], [1712, 1190], [200, 1190]];
