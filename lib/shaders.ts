/** Sets the graphics card compiling a program, without waiting for it: that can take a third of a second the first time. */
export const startProgram = (gl: WebGL2RenderingContext, vs: string, fs: string) => {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return program;
};

/**
 * Whether they've all compiled; throws if one couldn't. A browser that can't say
 * without finishing them holds the page up until they are, so only ask once
 * there's something to draw.
 */
export const programsReady = (gl: WebGL2RenderingContext, programs: WebGLProgram[]) => {
  const aside = gl.getExtension('KHR_parallel_shader_compile');
  if (aside && programs.some(program => !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR))) return false;
  for (const program of programs) {
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
    const logs = (gl.getAttachedShaders(program) ?? []).map(shader => gl.getShaderInfoLog(shader));
    throw new Error([gl.getProgramInfoLog(program), ...logs].filter(Boolean).join('\n') || 'shader');
  }
  return true;
};
