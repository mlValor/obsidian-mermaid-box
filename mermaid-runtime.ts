import mermaid, { type MermaidConfig } from "mermaid";
import { getStrings, type LanguageSetting } from "./i18n";

export { mermaid };

export const MERMAID_VERSION = "12.4.0";
export type DiagramColorTheme =
  | "obsidian"
  | "official"
  | "default"
  | "dark"
  | "forest"
  | "neutral"
  | "base";

export class OfficialMermaidRenderer {
  private renderVersion = 0;
  private destroyed = false;
  private readonly element: HTMLElement;
  private readonly source: string;
  private readonly getLanguage: () => LanguageSetting;
  private readonly getColorTheme: () => DiagramColorTheme;

  constructor(
    element: HTMLElement,
    source: string,
    getLanguage: () => LanguageSetting,
    getColorTheme: () => DiagramColorTheme
  ) {
    this.element = element;
    this.source = source;
    this.getLanguage = getLanguage;
    this.getColorTheme = getColorTheme;
  }

  async refresh(): Promise<void> {
    const version = ++this.renderVersion;
    const language = this.getLanguage();
    const text = getStrings(language);

    this.element.classList.remove("mermaid-box-error");
    this.element.classList.add("mermaid-box-official");

    if (!this.source.trim()) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      showError(this.element, text.emptyDiagramError, text.renderErrorTitle);
      return;
    }

    try {
      const result = await enqueueRender(async () => {
        mermaid.initialize(createMermaidConfig(this.getColorTheme()));
        return mermaid.render(nextRenderId(), this.source.trim());
      });

      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      const svg = parseSvg(result.svg);
      svg.setAttribute("data-mermaid-box-version", MERMAID_VERSION);
      this.element.dataset.mermaidBoxVersion = MERMAID_VERSION;
      this.element.replaceChildren(svg);
      this.element.classList.remove("mermaid-box-error");
      result.bindFunctions?.(this.element);
    } catch (error) {
      if (version !== this.renderVersion || this.destroyed) {
        return;
      }

      console.error("MermaidBox: failed to render Mermaid diagram", error);
      const message = error instanceof Error ? error.message : String(error);
      showError(this.element, message, text.renderErrorTitle);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.renderVersion++;
    this.element.replaceChildren();
  }
}

type MermaidThemeName = "default" | "dark" | "forest" | "neutral" | "base";

function createMermaidConfig(colorTheme: DiagramColorTheme): MermaidConfig {
  const dark = document.body.classList.contains("theme-dark");
  const base: MermaidConfig = {
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    fontFamily: readCssFontFamily()
  };

  if (colorTheme === "obsidian") {
    const diagramTheme = { theme: "base" as const };
    return {
      ...base,
      theme: "base",
      darkMode: dark,
      themeVariables: createObsidianThemeVariables(dark),
      ...diagramThemeOverrides(diagramTheme)
    };
  }

  if (colorTheme === "official") {
    // Mermaid 12.4 uses per-diagram redux-color + neo defaults. Do not force a
    // global theme in light mode, otherwise those per-diagram defaults win and
    // the explicit global theme variables appear to do nothing.
    if (!dark) {
      return { ...base, darkMode: false };
    }

    const reduxDark = { theme: "redux-dark-color" as const };
    return {
      ...base,
      theme: "dark",
      darkMode: true,
      flowchart: reduxDark,
      agentflow: reduxDark,
      sequence: reduxDark,
      class: reduxDark,
      state: reduxDark,
      er: reduxDark,
      requirement: reduxDark,
      usecase: reduxDark,
      venn: reduxDark,
      swimlane: reduxDark
    };
  }

  const diagramTheme = { theme: colorTheme };
  return {
    ...base,
    theme: colorTheme,
    darkMode: colorTheme === "dark",
    ...diagramThemeOverrides(diagramTheme)
  };
}

function diagramThemeOverrides(theme: { theme: MermaidThemeName }) {
  return {
    flowchart: theme,
    agentflow: theme,
    sequence: theme,
    class: theme,
    state: theme,
    er: theme,
    requirement: theme,
    usecase: theme,
    venn: theme,
    swimlane: theme
  };
}

interface ObsidianPalette {
  signature: string;
  dark: boolean;
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceHover: string;
  border: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  accentText: string;
  colors: string[];
}

let paletteCache: ObsidianPalette | null = null;

const COLOR_VARIABLES = [
  "--background-primary",
  "--background-primary-alt",
  "--background-secondary",
  "--background-secondary-alt",
  "--background-modifier-border",
  "--background-modifier-hover",
  "--text-normal",
  "--text-muted",
  "--text-faint",
  "--text-on-accent",
  "--interactive-accent",
  "--color-red",
  "--color-orange",
  "--color-yellow",
  "--color-green",
  "--color-cyan",
  "--color-blue",
  "--color-purple",
  "--color-pink"
] as const;

function createObsidianThemeVariables(
  dark: boolean
): NonNullable<MermaidConfig["themeVariables"]> {
  const palette = readObsidianPalette(dark);
  const chartColors = palette.colors;

  return {
    darkMode: dark,
    background: palette.background,
    fontFamily: readCssFontFamily(),
    fontSize: "14px",
    primaryColor: palette.surface,
    primaryBorderColor: palette.border,
    primaryTextColor: palette.text,
    mainBkg: palette.surface,
    nodeBorder: palette.border,
    nodeTextColor: palette.text,
    secondaryColor: palette.surfaceAlt,
    secondaryBorderColor: palette.border,
    secondaryTextColor: palette.text,
    tertiaryColor: palette.background,
    tertiaryBorderColor: palette.border,
    tertiaryTextColor: palette.muted,
    lineColor: palette.muted,
    defaultLinkColor: palette.muted,
    textColor: palette.text,
    titleColor: palette.text,
    clusterBkg: palette.surfaceAlt,
    clusterBorder: palette.border,
    edgeLabelBackground: palette.background,
    actorBkg: palette.surface,
    actorBorder: palette.border,
    actorTextColor: palette.text,
    actorLineColor: palette.muted,
    signalColor: palette.muted,
    signalTextColor: palette.text,
    labelBoxBkgColor: palette.surfaceAlt,
    labelBoxBorderColor: palette.border,
    labelTextColor: palette.text,
    loopTextColor: palette.text,
    noteBkgColor: palette.surfaceHover,
    noteBorderColor: palette.border,
    noteTextColor: palette.text,
    activationBkgColor: palette.surfaceHover,
    activationBorderColor: palette.accent,
    sequenceNumberColor: palette.accentText,
    classText: palette.text,
    requirementBackground: palette.surface,
    requirementBorderColor: palette.border,
    requirementTextColor: palette.text,
    requirementBorderSize: "1",
    relationColor: palette.muted,
    relationLabelBackground: palette.background,
    relationLabelColor: palette.text,
    attributeBackgroundColorOdd: palette.background,
    attributeBackgroundColorEven: palette.surfaceAlt,
    errorBkgColor: palette.surfaceHover,
    errorTextColor: readCssColor("--text-error", "#d1242f", dark),
    pie1: chartColors[0],
    pie2: chartColors[1],
    pie3: chartColors[2],
    pie4: chartColors[3],
    pie5: chartColors[4],
    pie6: chartColors[5],
    pie7: chartColors[6],
    pie8: chartColors[7],
    pie9: chartColors[8],
    pie10: chartColors[0],
    pie11: chartColors[2],
    pie12: chartColors[5],
    quadrant1Fill: palette.background,
    quadrant2Fill: palette.surface,
    quadrant3Fill: palette.surfaceAlt,
    quadrant4Fill: palette.surfaceHover,
    quadrant1TextFill: palette.text,
    quadrant2TextFill: palette.text,
    quadrant3TextFill: palette.text,
    quadrant4TextFill: palette.text,
    quadrantPointFill: palette.accent,
    quadrantPointTextFill: palette.accentText,
    quadrantXAxisTextFill: palette.text,
    quadrantYAxisTextFill: palette.text,
    quadrantInternalBorderStrokeFill: palette.border,
    quadrantExternalBorderStrokeFill: palette.border,
    quadrantTitleFill: palette.text,
    xyChart: {
      backgroundColor: palette.background,
      titleColor: palette.text,
      dataLabelColor: palette.text,
      legendTextColor: palette.text,
      xAxisTitleColor: palette.text,
      xAxisLabelColor: palette.text,
      xAxisTickColor: palette.muted,
      xAxisLineColor: palette.border,
      yAxisTitleColor: palette.text,
      yAxisLabelColor: palette.text,
      yAxisTickColor: palette.muted,
      yAxisLineColor: palette.border,
      plotColorPalette: chartColors.join(",")
    },
    radar: {
      axisColor: palette.muted,
      axisStrokeWidth: 1.5,
      axisLabelFontSize: 12,
      curveOpacity: 0.35,
      curveStrokeWidth: 2,
      graticuleColor: palette.border,
      graticuleStrokeWidth: 1,
      graticuleOpacity: 0.45,
      legendBoxSize: 12,
      legendFontSize: 12
    },
    wardley: {
      backgroundColor: palette.background,
      axisColor: palette.muted,
      axisTextColor: palette.text,
      gridColor: palette.border,
      componentFill: palette.surface,
      componentStroke: palette.border,
      componentLabelColor: palette.text,
      linkStroke: palette.muted,
      evolutionStroke: palette.accent,
      annotationStroke: palette.border,
      annotationTextColor: palette.text,
      annotationFill: palette.surfaceHover
    },
    arrowheadColor: palette.muted,
    flowContainerStroke: palette.border,
    fillType0: chartColors[0],
    fillType1: chartColors[1],
    fillType2: chartColors[2],
    fillType3: chartColors[3],
    fillType4: chartColors[4],
    fillType5: chartColors[5],
    fillType6: chartColors[6],
    fillType7: chartColors[7],
    venn1: chartColors[0],
    venn2: chartColors[1],
    venn3: chartColors[2],
    venn4: chartColors[3],
    venn5: chartColors[4],
    venn6: chartColors[5],
    venn7: chartColors[6],
    venn8: chartColors[7],
    vennTitleTextColor: palette.text,
    vennSetTextColor: palette.text,
    wardleyEvolutionColor: chartColors[4],
    archEdgeColor: palette.muted,
    archEdgeArrowColor: palette.muted,
    archEdgeWidth: 1.5,
    archGroupBorderColor: palette.border,
    archGroupBorderWidth: 1,
    emUiFill: palette.surface,
    emUiStroke: chartColors[6],
    emProcessorFill: palette.surfaceAlt,
    emProcessorStroke: chartColors[4],
    emReadModelFill: palette.background,
    emReadModelStroke: chartColors[5],
    emCommandFill: palette.surfaceHover,
    emCommandStroke: chartColors[3],
    emEventFill: palette.surface,
    emEventStroke: chartColors[1],
    emSwimlaneBackgroundOdd: palette.background,
    emSwimlaneBackgroundStroke: palette.border,
    emArrowhead: palette.muted,
    emRelationStroke: palette.muted,
    cynefin: {
      complexBg: palette.surface,
      complicatedBg: palette.surfaceAlt,
      clearBg: palette.background,
      chaoticBg: palette.surfaceHover,
      confusionBg: palette.background,
      boundaryColor: palette.border,
      boundaryWidth: 1.5,
      cliffColor: readCssColor("--text-warning", "#c69026", dark),
      cliffWidth: 3,
      arrowColor: palette.muted,
      arrowWidth: 1.5,
      labelColor: palette.text,
      textColor: palette.text,
      domainFontSize: "16px",
      itemFontSize: "12px"
    },
    treeView: {
      labelFontSize: "14px",
      labelColor: palette.text,
      lineColor: palette.border,
      iconColor: palette.muted,
      descriptionColor: palette.muted,
      highlightBg: palette.surfaceHover,
      highlightStroke: palette.accent
    },
    cScale0: chartColors[0],
    cScale1: chartColors[1],
    cScale2: chartColors[2],
    cScale3: chartColors[3],
    cScale4: chartColors[4],
    cScale5: chartColors[5],
    cScale6: chartColors[6],
    cScale7: chartColors[7],
    cScale8: chartColors[8],
    cScale9: chartColors[0],
    cScale10: chartColors[2],
    cScale11: chartColors[5]
  };
}

function readObsidianPalette(dark: boolean): ObsidianPalette {
  const computed = getComputedStyle(document.body);
  const signature = [
    dark ? "dark" : "light",
    ...COLOR_VARIABLES.map((name) => computed.getPropertyValue(name).trim())
  ].join("\u0000");

  if (paletteCache?.dark === dark && paletteCache.signature === signature) {
    return paletteCache;
  }

  const background = readCssColor("--background-primary", "#ffffff", dark);
  const surface = readCssColor("--background-secondary", "#f6f6f6", dark);
  const surfaceAlt = readCssColor(
    "--background-secondary-alt",
    readCssColor("--background-primary-alt", surface, dark),
    dark
  );
  const surfaceHover = readCssColor(
    "--background-modifier-hover",
    "#ececec",
    dark
  );
  const border = readCssColor(
    "--background-modifier-border",
    "#d0d0d0",
    dark
  );
  const text = readCssColor("--text-normal", "#222222", dark);
  const muted = readCssColor("--text-muted", "#666666", dark);
  const faint = readCssColor("--text-faint", "#999999", dark);
  const accent = readCssColor("--interactive-accent", "#7c3aed", dark);
  const accentText = readCssColor("--text-on-accent", "#ffffff", dark);
  const colors = [
    accent,
    readCssColor("--color-red", "#e5534b", dark),
    readCssColor("--color-orange", "#e0823d", dark),
    readCssColor("--color-yellow", "#c69026", dark),
    readCssColor("--color-green", "#57ab5a", dark),
    readCssColor("--color-cyan", "#39c5cf", dark),
    readCssColor("--color-blue", "#539bf5", dark),
    readCssColor("--color-purple", "#b083f0", dark),
    readCssColor("--color-pink", "#e275ad", dark)
  ];

  paletteCache = {
    signature,
    dark,
    background,
    surface,
    surfaceAlt,
    surfaceHover,
    border,
    text,
    muted,
    faint,
    accent,
    accentText,
    colors
  };
  return paletteCache;
}

function readCssColor(
  variable: string,
  fallback: string,
  dark: boolean
): string {
  let resolvedFallback = fallback;
  if (fallback.startsWith("--")) {
    resolvedFallback = readCssColor(
      fallback,
      dark ? "#2a2a2a" : "#f6f6f6",
      dark
    );
  }

  if (!getComputedStyle(document.body).getPropertyValue(variable).trim()) {
    return resolvedFallback;
  }

  const probe = document.createElement("span");
  probe.style.position = "fixed";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  probe.style.color = `var(${variable})`;
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return normalizeColor(resolved, resolvedFallback);
}

function normalizeColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return fallback;
  }

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) {
    return trimmed;
  }

  context.fillStyle = "#010203";
  context.fillStyle = trimmed;
  const normalized = String(context.fillStyle);
  if (/^#[0-9a-f]{6}$/i.test(normalized)) {
    return normalized;
  }

  const rgb = normalized.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/
  );
  if (!rgb) {
    return trimmed;
  }

  return `#${[rgb[1], rgb[2], rgb[3]]
    .map((channel) => Number(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

function readCssFontFamily(): string {
  const computed = getComputedStyle(document.body);
  return (
    computed.getPropertyValue("--font-mermaid").trim() ||
    computed.getPropertyValue("--font-text").trim() ||
    "sans-serif"
  );
}

let renderQueue: Promise<void> = Promise.resolve();
let renderCounter = 0;

function enqueueRender<T>(task: () => Promise<T>): Promise<T> {
  const next = renderQueue.then(task, task);
  renderQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function nextRenderId(): string {
  return `mermaid-box-${Date.now()}-${renderCounter++}`;
}

function parseSvg(svg: string): SVGSVGElement {
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  const parserError = parsed.querySelector("parsererror");

  if (parserError) {
    throw new Error("Mermaid returned invalid SVG markup.");
  }

  const root = parsed.documentElement;

  if (root.tagName.toLowerCase() !== "svg") {
    throw new Error("Mermaid did not return an SVG element.");
  }

  return document.importNode(root, true) as unknown as SVGSVGElement;
}

function showError(element: HTMLElement, message: string, title: string): void {
  element.replaceChildren();
  element.classList.add("mermaid-box-error");
  element.createDiv({ cls: "mermaid-box-error__title", text: title });
  element.createEl("pre").createEl("code", { text: message });
}
