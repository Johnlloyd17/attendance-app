// Supabase data functions (Phase 1+). Used when config is set.
const DB = {
  ready() { return typeof sbReady === "function" && sbReady(); },

  async signIn(email, password) {
    return await SB.auth.signInWithPassword({ email, password });
  },
  async signOut() { return await SB.auth.signOut(); },
  async session() {
    const { data } = await SB.auth.getSession();
    return data.session;
  },

  async listSchedules() {
    return await SB.from("schedule").select("*").order("id");
  },
  async addSchedule(row) {
    const res = await SB.from("schedule").insert(row).select().single();
    if (!res.error) await this.audit("add_schedule", row);
    return res;
  },
  async updateSchedule(id, fields) {
    const res = await SB.from("schedule").update(fields).eq("id", id).select().single();
    if (!res.error) await this.audit("update_schedule", { id, fields });
    return res;
  },
  async deleteSchedule(id) {
    const res = await SB.from("schedule").delete().eq("id", id);
    if (!res.error) await this.audit("delete_schedule", { id });
    return res;
  },

  async listEmployees() {
    return await SB.from("employee").select("*, schedule:schedule_id(id,name,start_time,end_time)").order("id");
  },
  async addEmployee(row) {
    const toSave = { ...row };
    if (toSave.pin) {
      toSave.pin_hash = await this.hashPin(toSave.pin);
      delete toSave.pin;
    }
    const res = await SB.from("employee").insert(toSave).select().single();
    if (!res.error) await this.audit("add_employee", { id: toSave.id, name: toSave.name, department: toSave.department });
    return res;
  },
  async updateEmployee(id, fields) {
    const toSave = { ...fields };
    if (toSave.pin) {
      toSave.pin_hash = await this.hashPin(toSave.pin);
      delete toSave.pin;
    } else {
      delete toSave.pin;
    }
    const res = await SB.from("employee").update(toSave).eq("id", id).select().single();
    if (!res.error) await this.audit("update_employee", { id, fields: { ...toSave, pin_hash: toSave.pin_hash ? "[set]" : undefined } });
    return res;
  },
  async deleteEmployee(id) {
    const res = await SB.from("employee").delete().eq("id", id);
    if (!res.error) await this.audit("delete_employee", { id });
    return res;
  },

  async listHolidays() {
    return await SB.from("holiday").select("*").order("day");
  },
  async addHoliday(row) {
    const res = await SB.from("holiday").insert(row).select().single();
    if (!res.error) await this.audit("add_holiday", row);
    return res;
  },
  async updateHoliday(day, fields) {
    const res = await SB.from("holiday").update(fields).eq("day", day).select().single();
    if (!res.error) await this.audit("update_holiday", { day, fields });
    return res;
  },
  async deleteHoliday(day) {
    const res = await SB.from("holiday").delete().eq("day", day);
    if (!res.error) await this.audit("delete_holiday", { day });
    return res;
  },

  async listKiosks() {
    return await SB.from("kiosk").select("id,name,latitude,longitude,radius_m,active,secret,created_at").order("id");
  },
  async addKiosk(row) {
    const res = await SB.from("kiosk").insert(row).select("id,name,latitude,longitude,radius_m,active,created_at").single();
    if (!res.error) await this.audit("add_kiosk", { id: row.id, name: row.name });
    return res;
  },
  async updateKiosk(id, fields) {
    const res = await SB.from("kiosk").update(fields).eq("id", id).select("id,name,latitude,longitude,radius_m,active,created_at").single();
    if (!res.error) await this.audit("update_kiosk", { id, fields });
    return res;
  },
  async deleteKiosk(id) {
    const res = await SB.from("kiosk").delete().eq("id", id);
    if (!res.error) await this.audit("delete_kiosk", { id });
    return res;
  },

  // Pairing code for a kiosk device. Only a hash is saved; the kiosk-pair function checks it.
  async createKioskPairing(kiosk_id, code, minutes = 10) {
    const s = await this.session();
    const code_hash = await this.hashPin(kiosk_id + ":" + code);
    const expires_at = new Date(Date.now() + minutes * 60000).toISOString();
    const res = await SB.from("kiosk_pairing").insert({ kiosk_id, code_hash, expires_at, created_by: s?.user?.email || "HR" });
    if (!res.error) await this.audit("kiosk_pairing_code", { kiosk_id });
    return { ...res, expires_at };
  },

  async hashPin(pin) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(pin)));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,"0")).join("");
  },

  async loginEmployee(id, pin) {
    return await SB.rpc("login_employee", { p_id: id, p_pin: pin }).single();
  },

  async registerDevice(employee_id, label, token) {
    return await SB.from("device").insert({ employee_id, label, token, status: "pending" }).select().single();
  },
  async getDeviceByToken(token) {
    return await SB.from("device").select("*").eq("token", token).maybeSingle();
  },
  async listDevices() {
    return await SB.from("device").select("*, employee:employee_id(id,name,department)").order("created_at", { ascending: false });
  },
  async approveDevice(id) {
    const s = await this.session();
    const res = await SB.from("device").update({ status: "approved", approved_by: s?.user?.email || "HR", approved_at: new Date().toISOString() }).eq("id", id).select().single();
    if (!res.error) await this.audit("approve_device", { id });
    return res;
  },
  async rejectDevice(id) {
    const s = await this.session();
    const res = await SB.from("device").update({ status: "revoked", approved_by: s?.user?.email || "HR", approved_at: new Date().toISOString() }).eq("id", id).select().single();
    if (!res.error) await this.audit("reject_device", { id });
    return res;
  },

  async listTodayScans() {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return await SB.from("scan").select("id,employee_id,device_id,kiosk_id,via,scanned_at,received_at,distance_m,result,flags,reviewed_at,pose,selfie_path").gte("scanned_at", start.toISOString()).order("scanned_at", { ascending: false }).limit(200);
  },
  async listScansRange(from, to) {
    const a = new Date(from + "T00:00:00"), b = new Date(to + "T23:59:59");
    return await SB.from("scan").select("id,employee_id,scanned_at,result,via,flags,distance_m").gte("scanned_at", a.toISOString()).lte("scanned_at", b.toISOString()).order("scanned_at");
  },
  async listRecentScans(limit = 10) {
    return await SB.from("scan").select("id,employee_id,result,via,scanned_at,flags,distance_m").order("scanned_at", { ascending: false }).limit(limit);
  },
  async markScanReviewed(id) {
    const s = await this.session();
    const res = await SB.from("scan").update({ reviewed_at: new Date().toISOString(), reviewed_by: s?.user?.email || "HR" }).eq("id", id).select().single();
    if (!res.error) await this.audit("review_scan", { id });
    return res;
  },
  async listRequests() {
    return await SB.from("request").select("*, employee:employee_id(id,name,department)").order("created_at", { ascending: false });
  },
  async listMyRequests(employeeId) {
    return await SB.from("request").select("*").eq("employee_id", employeeId).order("created_at", { ascending: false });
  },
  async addRequest(row) {
    const res = await SB.from("request").insert(row).select().single();
    if (!res.error) await this.audit("add_request", { id: res.data?.id, type: row.type, employee: row.employee_id });
    return res;
  },
  async decideRequest(id, status) {
    const s = await this.session();
    const req = await SB.from("request").select("*").eq("id", id).single();
    if (req.error || !req.data) return { error: req.error || { message: "Request not found." } };
    const r = req.data;
    const res = await SB.from("request").update({ status, decided_by: s?.user?.email || "HR", decided_at: new Date().toISOString() }).eq("id", id).select().single();
    if (res.error) return res;
    if (status === "Approved" && r.type === "correction") {
      const edit = await SB.from("time_edit").insert({
        employee_id: r.employee_id, request_id: r.id, day: r.date_from,
        old_in: null, old_out: null, new_in: r.new_in, new_out: r.new_out,
        reason: r.detail, requested_by: r.employee_id, approved_by: s?.user?.email || "HR",
      }).select().single();
      if (edit.error) return edit;
    }
    await this.audit("decide_request", { id, status, type: r.type });
    return res;
  },
  async listTimeEdits() {
    return await SB.from("time_edit").select("*, employee:employee_id(id,name)").order("created_at", { ascending: false });
  },

  async listBlackouts() {
    return await SB.from("blackout").select("*").order("from_day", { ascending: false });
  },
  async addBlackout(from_day, to_day, reason) {
    const s = await this.session();
    const res = await SB.from("blackout").insert({ from_day, to_day, reason, created_by: s?.user?.email || "HR" }).select().single();
    if (!res.error) await this.audit("add_blackout", { from_day, to_day, reason });
    return res;
  },
  async removeBlackout(id) {
    const res = await SB.from("blackout").delete().eq("id", id);
    if (!res.error) await this.audit("remove_blackout", { id });
    return res;
  },
  async listManualEntries() {
    return await SB.from("manual_entry").select("*, employee:employee_id(id,name)").order("day", { ascending: false });
  },
  async addManualEntry(row) {
    const s = await this.session();
    const toSave = { ...row, entered_by: s?.user?.email || "HR" };
    const res = await SB.from("manual_entry").insert(toSave).select().single();
    if (!res.error) await this.audit("add_manual_entry", { employee: row.employee_id, day: row.day });
    return res;
  },

  async listPinAttempts() {
    return await SB.from("pin_attempt").select("*").gt("fails", 0).order("last_try", { ascending: false });
  },

  async verifyScan(payload) {
    return await SB.functions.invoke("verify-scan", { body: payload });
  },

  async uploadSelfie(fileName, blob) {
    return await SB.storage.from("selfies").upload(fileName, blob, { upsert: true, contentType: "image/jpeg" });
  },
  async updateScanSelfie(scanId, selfie_path, pose) {
    return await SB.from("scan").update({ selfie_path, pose }).eq("id", scanId).select().single();
  },

  async audit(action, detail) {
    try {
      const s = await this.session();
      await SB.from("audit_log").insert({ actor: s?.user?.email || "unknown", action, detail });
    } catch (e) { /* audit should not block main action */ }
  },

  async exportAllData() {
    const tables = ["schedule", "employee", "holiday", "kiosk", "device", "scan", "audit_log"];
    const out = { exported_at: new Date().toISOString(), source: "supabase", tables: {} };
    for (const t of tables) {
      const { data, error } = await SB.from(t).select("*");
      if (error) return { error, table: t, data: null };
      out.tables[t] = data || [];
    }
    return { data: out, error: null };
  },

  async clearAllData() {
    const steps = [
      ["scan", "id"],
      ["device", "id"],
      ["employee", "id"],
      ["holiday", "day"],
      ["schedule", "id"],
      ["kiosk", "id"],
      ["audit_log", "id"],
    ];
    for (const [table, col] of steps) {
      const { error } = await SB.from(table).delete().not(col, "is", null);
      if (error) return { error, table };
    }
    return { data: { ok: true }, error: null };
  },
};
