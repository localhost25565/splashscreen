/** a sound file: importing it gives its address (the build puts it next to the game's code) */
declare module "*.mp3" {
  const address: string;
  export default address;
}
