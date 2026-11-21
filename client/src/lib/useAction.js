import { useState } from 'react';

/*
  The state every form action shares:
    const action = useAction()
    action.run(async () => { await apiSend(...) })   // sets pending → done or error
    action.pending, action.done
    action.fields     field name → message (from the server's 422 answer)
    action.formError  a message that belongs to no field (wrong password, network...)
  run() resolves to the callback's result, or undefined if it failed.
*/
export default function useAction() {
  const [state, setState] = useState({
    pending: false,
    error: null,
    done: false,
  });

  async function run(callback) {
    setState({ pending: true, error: null, done: false });
    try {
      const result = await callback();
      setState({ pending: false, error: null, done: true });
      return result;
    } catch (error) {
      setState({ pending: false, error, done: false });
      return undefined;
    }
  }

  return {
    ...state,
    fields: state.error?.fields ?? {},
    formError: state.error && !state.error.fields ? state.error.message : null,
    run,
  };
}
