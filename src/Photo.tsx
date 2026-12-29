export default function Photo({ shot }: { shot: HTMLCanvasElement }) {
  return (
    <canvas
      width="1080"
      height="810"
      className="photo"
      ref={(node) => {
        node?.getContext("2d")?.drawImage(shot, 0, 0);
      }}
    />
  );
}
