import { memo, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';

import { buildTree, pathPrefixes, TreeNode } from '../morse/tree';
import { colors, sansFont } from '../theme';

/** The chart is drawn 320 units wide. Its height follows the space on screen. */
const WIDTH = 320;
const MIN_HEIGHT = 220;
const MAX_HEIGHT = 420;
const DEFAULT_HEIGHT = 250;
/** Keeps the outermost nodes of the bottom row inside the drawing. */
const SIDE_PADDING = 6;
const TOP_PADDING = 12;
const BOTTOM_PADDING = 12;
const RADIUS = [5, 13, 13, 12, 9, 7];
const FONT_SIZE = [0, 14, 14, 13, 11, 9];
const DEEPEST = 5;

const NODES = buildTree();
const NODE_BY_CODE = new Map(NODES.map((node) => [node.code, node]));

function nodeX(node: TreeNode): number {
  return SIDE_PADDING + node.x * (WIDTH - 2 * SIDE_PADDING);
}

/**
 * Rows are spread evenly over the height. The bottom row has 32 slots that
 * are narrower than a node, so its neighbours alternate between two heights,
 * which takes half a row of extra space.
 */
function nodeY(node: TreeNode, height: number): number {
  const rowGap = (height - TOP_PADDING - BOTTOM_PADDING - RADIUS[DEEPEST]) / (DEEPEST + 0.5);
  const y = TOP_PADDING + node.depth * rowGap;
  if (node.depth < DEEPEST) return y;
  const slot = Math.floor(node.x * 2 ** node.depth);
  return slot % 2 === 0 ? y : y + rowGap / 2;
}

interface Props {
  /** Elements keyed so far for the letter in progress. */
  activeCode: string;
  /** Code of the letter that was just completed, if any. */
  committedCode: string | null;
}

/**
 * The decoding tree. Dotted lines lead left for a dit, dashed lines lead
 * right for a dah. The path keyed so far lights up.
 */
export const TreeChart = memo(function TreeChart({ activeCode, committedCode }: Props) {
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height: boxHeight } = event.nativeEvent.layout;
    if (width <= 0 || boxHeight <= 0) return;
    const fitted = Math.round((WIDTH * boxHeight) / width);
    setHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, fitted)));
  };

  const shownCode = activeCode !== '' ? activeCode : (committedCode ?? '');
  const isCommitted = activeCode === '' && committedCode !== null;

  const { onPath, tip } = useMemo(() => {
    const visited = new Set<string>();
    let last = '';
    for (const prefix of pathPrefixes(shownCode)) {
      // Stop where the keyed sequence leaves the chart.
      if (!NODE_BY_CODE.has(prefix)) break;
      visited.add(prefix);
      last = prefix;
    }
    // The tip only counts when the whole sequence is on the chart.
    return { onPath: visited, tip: last === shownCode && shownCode !== '' ? last : null };
  }, [shownCode]);

  const highlight = isCommitted ? colors.success : colors.accent;

  return (
    <View
      style={styles.container}
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Morse decoding tree. Dit goes left, dah goes right."
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${height}`}>
        <G>
          {NODES.filter((node) => node.code !== '').map((node) => {
            const parent = NODE_BY_CODE.get(node.code.slice(0, -1));
            if (!parent) return null;
            const isDit = node.code.endsWith('.');
            const lit = onPath.has(node.code);
            return (
              <Line
                key={`edge-${node.code}`}
                x1={nodeX(parent)}
                y1={nodeY(parent, height)}
                x2={nodeX(node)}
                y2={nodeY(node, height)}
                stroke={lit ? (isDit ? colors.dit : colors.dah) : isDit ? colors.ditDim : colors.dahDim}
                strokeWidth={isDit ? (lit ? 3.2 : 2) : lit ? 2.6 : 1.3}
                strokeLinecap="round"
                strokeDasharray={isDit ? '0.1 5' : '7 4'}
              />
            );
          })}
        </G>
        <G>
          {NODES.map((node) => {
            const x = nodeX(node);
            const y = nodeY(node, height);
            // The root only lights up once something has been keyed.
            const lit = shownCode !== '' && onPath.has(node.code);
            const isTip = node.code === tip;
            if (node.char === undefined) {
              // The root and the unnamed junctions are drawn as small dots.
              return (
                <Circle
                  key={`node-${node.code}`}
                  cx={x}
                  cy={y}
                  r={node.depth === 0 ? RADIUS[0] : 3.2}
                  fill={lit ? highlight : colors.border}
                />
              );
            }
            const radius = RADIUS[node.depth];
            const fontSize = FONT_SIZE[node.depth];
            return (
              <G key={`node-${node.code}`}>
                <Circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={isTip ? highlight : colors.panelRaised}
                  stroke={lit ? highlight : colors.border}
                  strokeWidth={lit ? 2 : 1}
                />
                <SvgText
                  x={x}
                  y={y + fontSize * 0.36}
                  fontSize={fontSize}
                  fontWeight="700"
                  fontFamily={sansFont}
                  textAnchor="middle"
                  fill={isTip ? colors.onAccent : lit ? highlight : colors.text}
                >
                  {node.char}
                </SvgText>
              </G>
            );
          })}
        </G>
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, alignSelf: 'stretch' },
});
