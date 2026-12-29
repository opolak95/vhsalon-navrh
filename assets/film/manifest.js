const film = {
  folder: 'assets/film/uvod',
  background: '#b8c5c9',
  // left, top, tileW a tileH vymezují sloup v obraze. Zbytek popisuje fázi pruhů na válci, viz scena/sloup-model.py.
  wide: { folder: 'siroky', shots: 180, width: 1600, height: 900, left: 936, top: 44, tileW: 400, tileH: 792,
    axis: [0.961262, 0.275637], leftEdge: [0.013211, 198.148919], rightEdge: [-0.007552, 406.863244], along: [-81.333834, 812.078165], phase: [0.020944, 0.162029, 0.015166, -0.014352, 0.011306, 0.01928, 1.145205, 0.001598, 0.022428, -0.00596, -0.003827, 0.031456, 0.002, -0.00464, -0.004234, 0.007069, -0.003601, 0.004409, 0.001968, -0.00022, -0.022646] },
  portrait: { folder: 'vyska', shots: 180, width: 1080, height: 1350, left: 544, top: 84, tileW: 496, tileH: 1152,
    axis: [0.984808, 0.173648], leftEdge: [0.00967, 196.165512], rightEdge: [-0.002539, 489.454055], along: [-54.404152, 1157.410474], phase: [0.020989, 0.161847, 0.014617, -0.015435, 0.011043, 0.018887, 1.14585, 0.001706, 0.021606, -0.000296, -0.000582, 0.029795, 0.0033, -0.002076, -0.004533, 0.00623, -0.00164, -0.001005, 0.000723, -0.003002, -0.016612] },
  turn: 6 // sekund na otočku
};
