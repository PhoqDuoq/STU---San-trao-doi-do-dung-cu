// Only same-origin requests from this loopback development server are translated.
// Foreign origins remain intact so Gateway CORS can reject them normally.
export function shouldOmitDevOrigin(origin: string | undefined, host: string | undefined): boolean {
  return !!host && ['127.0.0.1:5176', 'localhost:5176'].includes(host) && origin === `http://${host}`;
}
