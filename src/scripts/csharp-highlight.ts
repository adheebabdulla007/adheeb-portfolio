// Minimal C# tokenizer for one line of code, with Visual Studio's dark-theme colours.

export const VS_DARK = {
  background: '#1e1e1e',
  currentLine: '#2a2d2e',
  lineNumber: '#858585',
  text: '#dcdcdc',
  keyword: '#569cd6',
  control: '#c586c0',
  type: '#4ec9b0',
  method: '#dcdcaa',
  string: '#d69d85',
  number: '#b5cea8',
  comment: '#6a9955',
} as const;

export type Token = { text: string; color: string };

const KEYWORDS = new Set([
  'abstract', 'as', 'async', 'await', 'base', 'bool', 'class', 'const', 'decimal', 'default', 'int', 'interface',
  'internal', 'is', 'namespace', 'new', 'null', 'object', 'out', 'override', 'private', 'protected', 'public',
  'readonly', 'record', 'ref', 'sealed', 'static', 'string', 'this', 'true', 'false', 'using', 'var', 'void', 'in',
]);
const CONTROL = new Set(['break', 'case', 'catch', 'continue', 'do', 'else', 'finally', 'for', 'foreach', 'if', 'return', 'switch', 'throw', 'try', 'while', 'yield']);

const TOKEN = /(\/\/.*$)|(\$?"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?m?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;

export function tokenize(line: string): Token[] {
  const out: Token[] = [];
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    const [text, comment, str, num, word] = m;
    let color: string = VS_DARK.text;
    if (comment) color = VS_DARK.comment;
    else if (str) color = VS_DARK.string;
    else if (num) color = VS_DARK.number;
    else if (word) {
      const next = line.slice(TOKEN.lastIndex).trimStart()[0];
      if (CONTROL.has(word)) color = VS_DARK.control;
      else if (KEYWORDS.has(word)) color = VS_DARK.keyword;
      else if (next === '(' || (next === '<' && word.endsWith('Async'))) color = VS_DARK.method;
      else if (/^[A-Z]/.test(word)) color = VS_DARK.type;
    }
    out.push({ text, color });
  }
  return out;
}
