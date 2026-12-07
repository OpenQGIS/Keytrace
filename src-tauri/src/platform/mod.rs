use crate::keys::KeyPressEvent;

#[cfg(windows)]
mod win;

#[cfg(target_os = "macos")]
mod mac;

pub fn start_listener<F>(on_key: F)
where
    F: Fn(KeyPressEvent) + Send + Sync + 'static,
{
    #[cfg(windows)]
    win::start_listener(on_key);

    #[cfg(target_os = "macos")]
    mac::start_listener(on_key);

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = on_key;
    }
}

pub fn has_input_permission() -> bool {
    #[cfg(target_os = "macos")]
    {
        mac::has_input_permission()
    }
    #[cfg(not(target_os = "macos"))]
    {
        true
    }
}

pub fn open_permission_settings() {
    #[cfg(target_os = "macos")]
    {
        mac::open_permission_settings();
    }
}
