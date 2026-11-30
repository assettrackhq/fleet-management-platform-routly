/**
 * Turns the screencast's timestamped frames into the README's looping
 * animated WebP.
 *
 * WebP rather than GIF: the same twenty-five seconds at twenty frames a second
 * came out at 4.4 MB as a 128-colour GIF at fifteen, and at 1.4 MB as a WebP in
 * full colour. GitHub draws a README's WebP with an <img>, and every browser
 * animates it. It cannot be an MP4: GitHub only embeds video it hosts itself.
 */
import { spawn } from 'node:child_process';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`))
    );
  });
}

const ffmpeg = (...args) => run('ffmpeg', ['-y', '-loglevel', 'error', ...args]);

/**
 * @param frames  [{ file, at }] — `at` in seconds. The screencast only sends a
 *                frame when the page changed, so each lasts until the next.
 * @param end     when the lap stopped, on the same clock as `at`.
 */
export async function encode({ frames, end, work, file, width, fps, fade, quality }) {
  // The concat demuxer is how a frame gets a duration of its own. The last entry
  // is listed twice because the demuxer ignores the final duration otherwise.
  const lines = frames.map((frame, i) => {
    const next = frames[i + 1]?.at ?? end;
    return `file '${frame.file}'\nduration ${(next - frame.at).toFixed(4)}`;
  });
  lines.push(`file '${frames.at(-1).file}'`);
  const list = join(work, 'frames.txt');
  await writeFile(list, `${lines.join('\n')}\n`);

  const master = join(work, 'master.mp4');
  await ffmpeg(
    ...['-f', 'concat', '-safe', '0', '-i', list],
    ...['-vf', `fps=${fps},scale=${width}:-2:flags=lanczos,format=yuv420p`],
    ...['-c:v', 'libx264', '-preset', 'fast', '-crf', '6', master]
  );

  // Drop the first `fade` seconds and lay them over the last `fade`: the lap
  // then ends on the frame it starts with, and the loop has no cut in it.
  const length = end - frames[0].at;
  const looped = join(work, 'looped.mp4');
  await ffmpeg(
    ...['-i', master, '-filter_complex'],
    `[0]split[a][b];[a]trim=start=${fade},setpts=PTS-STARTPTS[body];` +
      `[b]trim=end=${fade},setpts=PTS-STARTPTS[head];` +
      `[body][head]xfade=transition=fade:duration=${fade}:offset=${(length - 2 * fade).toFixed(3)}[v]`,
    ...['-map', '[v]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '6', looped]
  );

  const stills = join(work, 'stills');
  await mkdir(stills);
  await ffmpeg('-i', looped, join(stills, '%05d.png'));
  const names = (await readdir(stills)).sort().map((name) => join(stills, name));

  // Below 85 the dark card backgrounds came apart into visible blocks. Frames
  // that repeat the one before cost next to nothing: the encoder stores only
  // the rectangle that changed.
  await run(
    'img2webp',
    [
      ...['-loop', '0', '-d', String(Math.round(1000 / fps))],
      ...['-lossy', '-q', String(quality), '-m', '4'],
      ...names,
      ...['-o', file],
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  );

  return { length: length - fade, frames: names.length };
}
