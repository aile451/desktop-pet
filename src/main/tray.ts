import { Tray, Menu, app, BrowserWindow, nativeImage } from 'electron';
import type { PetWindow } from './windows/pet-window';
import { openSettingsWindow } from './windows/settings-window';

let tray: Tray | null = null;

export function createTray(petWindow: PetWindow): void {
  // Create tray with empty placeholder icon (avoids PNG load issues)
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示宠物',
      click: () => {
        petWindow.show();
        petWindow.focus();
      },
    },
    {
      label: '隐藏宠物',
      click: () => {
        petWindow.hide();
      },
    },
    { type: 'separator' },
    {
      label: '开机自启',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (menuItem) => {
        app.setLoginItemSettings({
          openAtLogin: menuItem.checked,
          path: process.execPath,
          args: menuItem.checked ? ['--hidden'] : [],
        });
      },
    },
    { type: 'separator' },
    {
      label: '状态',
      submenu: [
        {
          label: '跟随时间',
          type: 'radio',
          checked: true,
          click: () => petWindow.getWebContents().send('pet-state-override', null),
        },
        { type: 'separator' },
        {
          label: '😴 睡觉',
          type: 'radio',
          click: () => petWindow.getWebContents().send('pet-state-override', 'sleeping'),
        },
        {
          label: '💻 工作',
          type: 'radio',
          click: () => petWindow.getWebContents().send('pet-state-override', 'working'),
        },
        {
          label: '😪 午休',
          type: 'radio',
          click: () => petWindow.getWebContents().send('pet-state-override', 'napping'),
        },
        {
          label: '🎮 娱乐',
          type: 'radio',
          click: () => petWindow.getWebContents().send('pet-state-override', 'playing'),
        },
      ],
    },
    { type: 'separator' },
    {
      label: '设置',
      click: () => {
        openSettingsWindow();
      },
    },
    {
      label: '关于',
      click: () => {
        BrowserWindow.getAllWindows()[0]?.webContents?.send('show-about');
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        petWindow.savePosition();
        app.quit();
      },
    },
  ]);

  tray.setToolTip('Desktop Pet');
  tray.setContextMenu(contextMenu);

  // Click on tray icon to show/hide pet
  tray.on('click', () => {
    if (petWindow.isVisible()) {
      petWindow.hide();
    } else {
      petWindow.show();
      petWindow.focus();
    }
  });
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}