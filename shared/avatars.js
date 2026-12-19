export const avatarPresets = [
  { id: "01", name: "Alex", src: "/avatars/avatar-01.svg" },
  { id: "02", name: "Camille", src: "/avatars/avatar-02.svg" },
  { id: "03", name: "Sam", src: "/avatars/avatar-03.svg" },
  { id: "04", name: "Charlie", src: "/avatars/avatar-04.svg" },
  { id: "05", name: "Lou", src: "/avatars/avatar-05.svg" },
  { id: "06", name: "Robin", src: "/avatars/avatar-06.svg" },
  { id: "07", name: "Noa", src: "/avatars/avatar-07.svg" },
  { id: "08", name: "Sacha", src: "/avatars/avatar-08.svg" },
  { id: "09", name: "Jules", src: "/avatars/avatar-09.svg" },
  { id: "10", name: "Max", src: "/avatars/avatar-10.svg" },
  { id: "11", name: "Morgan", src: "/avatars/avatar-11.svg" },
  { id: "12", name: "Eden", src: "/avatars/avatar-12.svg" },
];
export const isPresetAvatar = (value) =>
  avatarPresets.some((avatar) => avatar.src === value);
