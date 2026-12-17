const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

module.exports = {
    packagerConfig: {
        name: 'ToxRead',
        asar: true,
        icon: 'electron/icons/flask',
        ignore: (file) => {
            if (!file) return false;
            const keep = ['/package.json', '/electron', '/dist', '/node_modules'];
            if (file === '/electron/java' || file.startsWith('/electron/java/')) return true;
            return !keep.some((k) => file === k || file.startsWith(k + '/'));
        },
        extraResource: [
            './electron/java/Toxread-0.29.jar',
            process.platform === 'darwin'
                ? './electron/java/jdk-25.0.2.jdk'
                : './electron/java/jdk-25.0.1'
        ],
        osxSign: false, //{},
        osxNotarize: false /*{
      tool: 'notarytool',
      appleId: process.env.APPLE_ID,
      appleIdPassword: process.env.APPLE_PASSWORD,
      teamId: process.env.APPLE_TEAM_ID
    }*/
    },
    rebuildConfig: {
        arch: 'arm64',
        platform: 'darwin',
    },
    makers: [
        {
            name: '@electron-forge/maker-squirrel',
            config: {
                // sign only when a certificate password is provided (cert.pfx must exist in frontend/)
                ...(process.env.CERTIFICATE_PASSWORD
                    ? { certificateFile: './cert.pfx', certificatePassword: process.env.CERTIFICATE_PASSWORD }
                    : {}),
                // Squirrel puts this text in the shortcut description: if it is longer than
                // 260 chars it corrupts the shortcut icon (white icon on the desktop), so
                // don't use the long description from package.json
                description: 'ToxRead - read-across and structural alerts for chemical toxicity',
                icon: 'electron/icons/flask.ico',
                iconUrl: 'https://amcc.it/sharing/internal-pq/flask.ico', // it needs for the icon in the menu and control panel windows system. it must be an url
                setupIcon: 'electron/icons/installer.ico',
                // animation shown by Setup.exe while installing (same look as the backend splash)
                loadingGif: 'electron/icons/installing.gif'
            }
        },
        // {
        //     name: '@electron-forge/maker-zip',
        //     platforms: ['darwin'],
        // },
        // {
        //     name: '@electron-forge/maker-deb',
        //     config: {
        //         options: {
        //             icon: 'icons/flask.png'
        //         }
        //     },
        // },
        // {
        //     name: '@electron-forge/maker-rpm',
        //     config: {},
        // },
        // {
        //     name: '@electron-forge/maker-dmg',
        //     config: {
        //         format: 'ULFO',
        //         icon: ''
        //     }
        // }{
        //     name: '@electron-forge/maker-zip',
        //     platforms: ['darwin'],
        // },
        // {
        //     name: '@electron-forge/maker-deb',
        //     config: {
        //         options: {
        //             icon: 'icons/flask.png'
        //         }
        //     },
        // },
        // {
        //     name: '@electron-forge/maker-rpm',
        //     config: {},
        // },
        // {
        //     name: '@electron-forge/maker-dmg',
        //     config: {
        //         format: 'ULFO',
        //         icon: ''
        //     }
        // }
    ],
    plugins: [
        {
            name: '@electron-forge/plugin-auto-unpack-natives',
            config: {},
        },
        // Fuses are used to enable/disable various Electron functionality
        // at package time, before code signing the application
        new FusesPlugin({
            version: FuseVersion.V1,
            [FuseV1Options.RunAsNode]: false,
            [FuseV1Options.EnableCookieEncryption]: true,
            [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
            [FuseV1Options.EnableNodeCliInspectArguments]: false,
            [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
            [FuseV1Options.OnlyLoadAppFromAsar]: true,
            [FuseV1Options.GrantFileProtocolExtraPrivileges]: false
        }),
    ],
};
