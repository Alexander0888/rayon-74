// Only this small controller is loaded with the tour. The mesh cut,
// inner volumes, animation data and materials wait for a second gesture.
export function createPeeling(subject, notify, sound) {
  let asset, movie, load, driver, track;
  function cancel() {
    load?.abort();
    load = null;
    movie = null;
    track?.stop();
  }
  async function launch(controls, renderer, scene, wake) {
    const detail = subject.fruitModel;
    if (!detail || movie || load) return;
    controls.takeControl();
    const shot = controls.beginShot();
    load = new AbortController();
    const { signal } = load;
    notify();
    let candidate;
    try {
      if (!asset) {
        const api = await import('./spiral/index.js');
        if (signal.aborted) return;
        driver = api.timeline;
        track ??= api.createTrack(sound);
        // Compose the existing uncut fruit during the worker pass.
        // Time on the actual tear starts only after shader preparation.
        movie = driver(null,detail,subject,controls,shot,notify,track);
        wake();
        notify();
        candidate = await api.developSpiral(detail,signal);
        if (!candidate || signal.aborted) return;
        await renderer.compileAsync(candidate.group,subject.view,scene);
        if (signal.aborted) return;
        asset = candidate;
        movie.attach(asset);
      } else {
        movie = driver(asset,detail,subject,controls,shot,notify,track);
      }
      wake();
    } catch (error) {
      if (!signal.aborted) {
        movie=null;
        controls.setHome(subject.angle);
        console.error(error);
      }
    } finally {
      if (candidate && candidate!==asset) candidate.dispose();
      if (!signal.aborted) { load=null; notify(); }
    }
  }
  return {
    fruit:true, launch,
    get state() { return movie?.state ?? (load ? { phase:'loading', paused:false } : null); },
    get active() { return Boolean(movie || load); },
    get paused() { return Boolean(movie?.paused); },
    pick(point) {
      if (!load && !movie && subject.fruitModel?.onSkin(point,subject.view)) return 'flavedo';
    },
    update(dt,size,orientation,reduced) {
      if (!movie) return null;
      const action = movie.update(dt,size,reduced);
      if (!action?.finished) return action;
      cancel();
      notify();
      return null;
    },
    gather(fast) {
      if (load) {
        load.abort();
        load=null;
        if (!movie) { notify(); return; }
      }
      movie?.gather(fast);
    },
    pause: () => movie?.pause(),
    nextView: () => movie?.nextView(),
    silence: () => track?.stop(),
    dispose() { cancel(); track?.dispose(); asset?.dispose(); },
  };
}
