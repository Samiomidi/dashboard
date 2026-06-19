function fa(value: string) {
  return new TextDecoder().decode(
    Uint8Array.from(atob(value), (char) => char.charCodeAt(0)),
  );
}

export const EXCEL_TEXT = {
  projects: fa("2b7YsdmI2pjZh+KAjNmH2Kcg2Ygg2KrYrti124zYteKAjNmH2Kc="),
  clients: fa("2qnYp9ix2YHYsdmF2KfZh9in"),
  clientTypes: fa("2YbZiNi5INqp2KfYsdmB2LHZhdin"),
  statuses: fa("2YjYtti524zYquKAjNmH2KfbjCDaqdmE2KfZhg=="),
  managers: fa("2YXYr9uM2LHYp9mGINm+2LHZiNqY2Yc="),
  costCenters: fa("2YXYsdin2qnYsiDZh9iy24zZhtmH"),
  order: fa("2LHYr9uM2YE="),
  id: fa("2qnYryDZvtix2YjamNmH"),
  name: fa("2YbYp9mFINm+2LHZiNqY2Yc="),
  status: fa("2YjYtti524zYqiDZvtix2YjamNmH"),
  clientType: fa("2YbZiNi5INqp2KfYsdmB2LHZhdin"),
  client: fa("2qnYp9ix2YHYsdmF2Kc="),
  manager: fa("2YXYr9uM2LEg2b7YsdmI2pjZhw=="),
  costCenter: fa("2qnYryDZhdix2qnYsiDZh9iy24zZhtmH"),
  contractType: fa("2YbZiNi5INmF2KfZhNuMINmC2LHYp9ix2K/Yp9iv"),
  currency: fa("2YbZiNi5INin2LHYsg=="),
  start: fa("2KrYp9ix24zYriDYtNix2YjYuQ=="),
  finish: fa("2KrYp9ix24zYriDZvtin24zYp9mGINio2LHZhtin2YXZh+KAjNin24w="),
  key: fa("2qnZhNuM2K8="),
  label: fa("2LnZhtmI2KfZhg=="),
  value: fa("2YXZgtiv2KfYsQ=="),
  progressPercent: fa("2b7bjNi02LHZgdiqINqp2YQ="),
  invalidTitle: fa("2YXZgtiv2KfYsSDZhtin2YXYudiq2KjYsQ=="),
  invalidText: fa("2YTYt9mB2KfZiyDZhdmC2K/Yp9ixINix2Kcg2KfYsiDZhNuM2LPYqiDZhdis2KfYsiDYp9mG2KrYrtin2Kgg2qnZhtuM2K8u"),
  fullFile: fa("ZGFzaGJvYXJkLWNvbXBsZXRlLWRhdGEueGxzeA=="),
  contractList: fa("2LHbjNin2YTbjCzYp9ix2LLbjCzYsduM2KfZhNuM2Iwg2KfYsdiy24w="),
};
