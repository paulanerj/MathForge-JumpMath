/** A 60Hz simulation clock independent of display refresh. Accumulation is bounded. */
export class FixedStepClock {
  static readonly STEP_SECONDS = 1 / 60;
  private remainder = 0;
  reset(): void { this.remainder = 0; }
  advance(elapsedSeconds: number, maxElapsedSeconds: number, tick: (dt:number)=>void): {steps:number;droppedSeconds:number} {
    const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0,elapsedSeconds) : 0;
    const cap = Number.isFinite(maxElapsedSeconds) ? Math.max(0,Math.min(0.1,maxElapsedSeconds)) : 0.1;
    const accepted = Math.min(elapsed,cap);
    this.remainder += accepted;
    let steps = 0;
    const dt = FixedStepClock.STEP_SECONDS;
    while (this.remainder + 1e-10 >= dt && steps < 6) {
      this.remainder = Math.max(0,this.remainder-dt);
      tick(dt);
      steps++;
    }
    return {steps,droppedSeconds:elapsed-accepted};
  }
}
