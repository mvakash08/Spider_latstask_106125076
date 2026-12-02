// Loads data for a page and gives it loading / error / reload states.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

export function useFetch(url) {
  const [state, setState] = useState({ url: null, data: null, error: '' });

  const reload = useCallback(async () => {
    try {
      const data = await api.get(url);
      setState({ url, data, error: '' });
    } catch (error) {
      setState({ url, data: null, error: error.message });
    }
  }, [url]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Results for a previous URL are ignored while the new one loads.
  const current = state.url === url;
  return { data: current ? state.data : null, error: current ? state.error : '', loading: !current, reload };
}
