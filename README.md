<p align="center">
<img src="./icons/icon.svg" height=128 width=128>
</p>

<h1 align="center">Art Saver</h1>

A Webextension to easily download art submissions directly from the thumbnail.

## How to use

Simply hover over a thumbnail on any page of the website and click the download button.
<img src="./icons/download.svg" width=16 height=16>

Submissions that have already been downloaded will show a green checkmark.
<img src="./icons/check_green.svg" width=16 height=16>

If you don't want to download use de filter button, so will not download them.
<img src="./icons/Filter.svg" width=16 height=16>

Change your mind, well click in the filter again.
<img src="./icons/Filtered.svg" width=16 height=16>

Check the [Wiki][wiki] for additional information.

View the [Supported Sites][sites].

## Features

- Custom filenames
- Download full image resolution
- Export and restore the information on what you saved

## FAQ

### How do I change the root download folder?

For automatic downloading, the root download folder is limited to the browsers default downloads folder. This is set in `Settings > General > Files and Applications > save files to`.

## Download

[![For Firefox][gta]][addon]

## Developing

> Requirements: [Node.js 25][nodejs], npm 11

1. Clone the repository `git clone https://github.com/solorey/Art-Saver`
2. Run `npm run install`
3. Run `npm run build`

This will create the extension in a new `dist/` folder

### Testing Methods

#### 1. Using Temporary Installation

1. Enter `about:debugging` in the URL bar and click `This Firefox`
2. Click `Load Temporary Add-on...` and select the `dist/manifest.json` file

#### 2. Using `web-ext`

1. Run `npm run test` to load the built extension on a blank browser profile

## Credits

Inspired by:

- [Px Downloader][px]
- [Raccoony][raccony]

Code used:

- [UPNG.js][upng] : for APNG encoding
- [UZIP.js][uzip] : for ZIP encoding
- [gif.js][gif] : for GIF encoding
- [Whammy][whammy] : for WebM encoding
- [DOMPurify][dompurify]

[wiki]: https://github.com/solorey/Art-Saver/wiki
[sites]: https://github.com/solorey/Art-Saver/wiki/Supported-Sites
[addon]: https://addons.mozilla.org/firefox/addon/art-saver/
[gta]: https://blog.mozilla.org/addons/files/2015/11/get-the-addon.png
[px]: https://addons.mozilla.org/firefox/addon/px-downloader/
[raccony]: https://github.com/Simon-Tesla/RaccoonyWebEx
[upng]: https://github.com/photopea/UPNG.js/
[uzip]: https://github.com/photopea/UZIP.js/
[gif]: https://jnordberg.github.io/gif.js/
[dompurify]: https://github.com/cure53/DOMPurify
[whammy]: https://github.com/antimatter15/whammy
[nodejs]: https://nodejs.org
