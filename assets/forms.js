// Souq 974 website forms (contact, delete account).
// Messages go into the app's `contact_messages` table in Souq 974's Supabase project, the same table the app's
// Contact us screen writes to (supabase/SCHEMA.md). The publishable key is public by design (it is also in the app,
// lib/constants.dart); row-level security only lets a guest insert a new "open" message with no user id, with an
// email or a phone to reply to, and a flood limit (20 guest messages in 10 minutes for the whole project).
// SUPABASE_URL and SUPABASE_KEY are written by build_site.py from its settings.
(function () {
  var SUPABASE_URL = 'https://tuatiokyplohavarqqxe.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_NkjMT2zVtmhowcp730B2Xw_bnAViC2D';

  var ar = document.documentElement.lang === 'ar';
  var t = ar
    ? {
        sending: 'جارٍ الإرسال…',
        contactOk: 'شكراً لك! وصلتنا رسالتك وسنرد عليك في أقرب وقت.',
        deleteOk: 'تم استلام طلب حذف الحساب. سنتحقق من أن الحساب لك ثم نحذفه خلال 30 يوماً كحد أقصى، وسنُعلمك عند الانتهاء.',
        rate: 'عدد كبير من الرسائل حالياً، يرجى المحاولة بعد قليل.',
        fail: 'تعذّر الإرسال. تحقق من اتصالك وحاول مرة أخرى.',
        needReply: 'يرجى إدخال البريد الإلكتروني أو رقم الهاتف لنتمكن من الرد عليك.',
        needName: 'يرجى إدخال الاسم (حرفان على الأقل).',
        short: 'الرسالة قصيرة جداً (10 أحرف على الأقل).',
      }
    : {
        sending: 'Sending…',
        contactOk: 'Thank you! We received your message and will get back to you soon.',
        deleteOk: 'Your account deletion request was received. We will check that the account is yours, delete it within 30 days at most, and let you know when it is done.',
        rate: 'Too many messages right now. Please try again in a few minutes.',
        fail: 'Could not send. Check your connection and try again.',
        needReply: 'Please enter an email or a phone number so we can reply.',
        needName: 'Please enter your name (at least 2 characters).',
        short: 'The message is too short (at least 10 characters).',
      };

  function val(form, name) {
    var el = form.elements[name];
    return el ? String(el.value || '').trim() : '';
  }

  function show(box, cls, msg) {
    box.className = 'status ' + cls;
    box.textContent = msg;
    box.setAttribute('role', cls === 'err' ? 'alert' : 'status');
  }

  async function send(row) {
    var res = await fetch(SUPABASE_URL + '/rest/v1/contact_messages', {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      var body = await res.text();
      var err = new Error(body);
      err.rate = /too many/i.test(body);
      throw err;
    }
  }

  function common(f) {
    var name = val(f, 'name');
    var email = val(f, 'email');
    var phone = val(f, 'phone');
    if (name.length < 2) throw t.needName;
    if (!email && !phone) throw t.needReply;
    return { name: name.slice(0, 80), email: email ? email.slice(0, 120) : null, phone: phone ? phone.slice(0, 30) : null };
  }

  function wire(form, build, okMsg, after) {
    var box = form.querySelector('.status');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn.textContent;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (val(form, 'website')) return; // honeypot: bots fill hidden fields
      var row;
      try {
        row = build(form);
      } catch (msg) {
        show(box, 'err', String(msg));
        return;
      }
      btn.disabled = true;
      btn.textContent = t.sending;
      try {
        await send(row);
        form.reset();
        show(box, 'ok', okMsg);
      } catch (err) {
        show(box, 'err', err.rate ? t.rate : t.fail);
      } finally {
        btn.textContent = label;
        btn.disabled = false;
        if (after) after(form);
      }
    });
  }

  var contact = document.getElementById('contact-form');
  if (contact) {
    wire(
      contact,
      function (f) {
        var row = common(f);
        var message = val(f, 'message');
        if (message.length < 10) throw t.short;
        row.topic = val(f, 'topic') || 'general';
        row.message = ('[Website] ' + message).slice(0, 2000);
        return row;
      },
      t.contactOk
    );
  }

  var del = document.getElementById('delete-form');
  if (del) {
    var confirmBox = del.elements.confirm;
    var delBtn = del.querySelector('button[type="submit"]');
    var sync = function () { delBtn.disabled = !confirmBox.checked; };
    confirmBox.addEventListener('change', sync);
    del.addEventListener('reset', function () { setTimeout(sync); });
    sync();
    wire(
      del,
      function (f) {
        var row = common(f);
        var reason = val(f, 'reason');
        var lines = [
          '[ACCOUNT DELETION REQUEST — Website]',
          'Account email: ' + (row.email || '-'),
          'Account phone: ' + (row.phone || '-'),
          'Sign-in method: ' + (val(f, 'method') || '-'),
          'Language: ' + (ar ? 'ar' : 'en'),
        ];
        if (reason) lines.push('Reason: ' + reason);
        row.topic = 'account';
        row.message = lines.join('\n').slice(0, 2000);
        return row;
      },
      t.deleteOk,
      function () { setTimeout(sync); }
    );
  }
})();
