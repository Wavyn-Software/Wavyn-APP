//! The icon of a program, as a PNG.

use windows::Win32::Foundation::SIZE;
use windows::Win32::Graphics::Gdi::{
    BI_RGB, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC,
    DeleteObject, GetDIBits,
};
use windows::Win32::System::Com::{COINIT_MULTITHREADED, CoInitializeEx};
use windows::Win32::UI::Shell::{
    IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_ICONONLY,
};
use windows::core::HSTRING;

use super::find::{Place, newest};

const SIZE_PX: i32 = 64;

/// It reads the disk: not in a task of the runtime.
pub fn png(place: &Place, file: &str) -> anyhow::Result<Vec<u8>> {
    let name = match place {
        Place::File(path) => HSTRING::from(path.as_path()),
        Place::Updater(path) => HSTRING::from(
            newest(path.parent().unwrap_or(path), file)
                .as_deref()
                .unwrap_or(path),
        ),
        Place::Store(id) => HSTRING::from(format!(r"shell:AppsFolder\{id}")),
    };
    let mut pixels = vec![0u8; (SIZE_PX * SIZE_PX * 4) as usize];
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let item: IShellItemImageFactory = SHCreateItemFromParsingName(&name, None)?;
        let bitmap = item.GetImage(
            SIZE {
                cx: SIZE_PX,
                cy: SIZE_PX,
            },
            SIIGBF_ICONONLY,
        )?;
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: SIZE_PX,
                // From top to bottom
                biHeight: -SIZE_PX,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let screen = CreateCompatibleDC(None);
        let lines = GetDIBits(
            screen,
            bitmap,
            0,
            SIZE_PX as u32,
            Some(pixels.as_mut_ptr().cast()),
            &mut info,
            DIB_RGB_COLORS,
        );
        let _ = DeleteDC(screen);
        let _ = DeleteObject(bitmap.into());
        anyhow::ensure!(lines == SIZE_PX, "GetDIBits: {lines}");
    }
    // From BGRA with the colors already multiplied by the transparency
    for pixel in pixels.as_chunks_mut::<4>().0 {
        pixel.swap(0, 2);
        let alpha = u32::from(pixel[3]);
        for color in &mut pixel[..3] {
            let plain = (u32::from(*color) * 255).checked_div(alpha);
            *color = plain.unwrap_or_default().min(255) as u8;
        }
    }
    let mut data = Vec::new();
    let mut encoder = png::Encoder::new(&mut data, SIZE_PX as u32, SIZE_PX as u32);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    encoder.write_header()?.write_image_data(&pixels)?;
    Ok(data)
}
