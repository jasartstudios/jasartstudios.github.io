// A button only asks GitHub to send the email, so this follows the run to learn what happened.
import { toast } from './toast.js';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 'success', 'failure', or 'unknown' if GitHub has not finished in time. */
async function outcome(client, previous, { every, tries }) {
  for (let i = 0; i < tries; i += 1) {
    await pause(every);
    const run = (await client.runs()).find((r) => r.id > previous);
    if (!run) continue;
    // The "Password" step sends the email; later publishing steps do not affect it.
    const step = (await client.jobs(run.id))[0]?.steps?.find((s) => s.name === 'Password');
    if (step?.status === 'completed') return step.conclusion === 'success' ? 'success' : 'failure';
    if (run.status === 'completed') return 'failure';
  }
  return 'unknown';
}

async function send(client, branch, action, words, timing = { every: 5000, tries: 48 }) {
  toast(words.pending);
  let requested = false;
  try {
    const previous = Math.max(0, ...(await client.runs()).map((r) => r.id));
    await client.run(action, branch);
    requested = true;
    const result = await outcome(client, previous, timing);
    if (result === 'success') toast(words.success, 'success');
    else if (result === 'failure') toast('The email was not sent. Open the Actions tab on GitHub to see why.', 'error');
    else toast('No result yet. Check your inbox, or the Actions tab on GitHub.', 'error');
  } catch (error) {
    toast(requested ? `The email was requested, but the result could not be read. ${error.message}` : `The email was not requested. ${error.message}`, 'error');
  }
}

export const emailPassword = (client, branch) => send(client, branch, 'email', {
  pending: 'Sending the password email…',
  success: 'Password emailed. Check your inbox and spam folder.',
});

export const emailResetLink = (client, branch) => send(client, branch, 'reset-link', {
  pending: 'Sending the reset link…',
  success: 'Reset link emailed. Check your inbox and spam folder.',
});
