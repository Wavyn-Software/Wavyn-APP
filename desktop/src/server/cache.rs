//! A cache of async values by key (server/core/AsyncCache.ts): simultaneous requests of a key share one load, and the
//! values that shouldn't be kept (failures) are loaded again next time.

use std::collections::HashMap;
use std::future::Future;
use std::sync::{Arc, Mutex};

type Slot<V> = Arc<tokio::sync::Mutex<Option<V>>>;

pub struct AsyncCache<V> {
    entries: Mutex<Option<HashMap<String, Slot<V>>>>,
    should_cache: fn(&V) -> bool,
}

impl<V: Clone> AsyncCache<V> {
    pub const fn new(should_cache: fn(&V) -> bool) -> Self {
        Self {
            entries: Mutex::new(None),
            should_cache,
        }
    }

    pub async fn get<F, Fut>(&self, key: &str, loader: F) -> V
    where
        F: FnOnce(String) -> Fut,
        Fut: Future<Output = V>,
    {
        let slot = {
            let mut entries = self.entries.lock().unwrap();
            entries
                .get_or_insert_with(HashMap::new)
                .entry(key.to_string())
                .or_default()
                .clone()
        };
        let mut value = slot.lock().await;
        if let Some(cached) = value.as_ref() {
            return cached.clone();
        }
        let loaded = loader(key.to_string()).await;
        if (self.should_cache)(&loaded) {
            *value = Some(loaded.clone());
        } else {
            // Not kept: the next request loads it again
            let mut entries = self.entries.lock().unwrap();
            if let Some(map) = entries.as_mut()
                && map
                    .get(key)
                    .is_some_and(|current| Arc::ptr_eq(current, &slot))
            {
                map.remove(key);
            }
        }
        loaded
    }
}
