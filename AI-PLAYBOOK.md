# AI Playbook — نظام خدمة الموظفين

هذا الملف يوضح تطبيق الذكاء الاصطناعي بشكل عملي داخل نظام التذاكر بدون تعقيد.

## 1) السيناريوهات الأساسية (MVP)

### A) تصنيف التذاكر (Classification)
**الهدف:** تحويل نص المشكلة إلى فئة دقيقة (HR / IT / Payroll / Admin).

**المدخلات:**
- عنوان التذكرة
- وصف المشكلة
- القسم

**المخرجات:**
- `category`
- `confidence`
- `reason`

---

### B) أولوية تلقائية (Priority Suggestion)
**الهدف:** اقتراح أولوية عادلة تقلل التأخير.

**المخرجات:**
- `priority` (Low/Medium/High/Critical)
- `impact_scope` (فرد/فريق/شركة)
- `reason`

---

### C) التوجيه الذكي (Assignment Suggestion)
**الهدف:** اقتراح أفضل Agent وفق:
- المهارة
- الحمل الحالي
- زمن حل سابق لنفس النوع

**المخرجات:**
- `recommended_agent`
- `backup_agent`
- `reason`

---

### D) تلخيص الحالة (Manager Summary)
**الهدف:** تمكين المدير من مراجعة سريعة.

**المخرجات:**
- `current_status_summary`
- `last_action`
- `next_best_action`
- `sla_risk` (Low/Medium/High)

---

### E) رد مقترح للموظف (Draft Reply)
**الهدف:** تسريع الرد مع الحفاظ على نبرة احترافية.

**قاعدة مهمة:**
- الرد المقترح لا يرسل تلقائيًا قبل مراجعة Agent.

---

## 2) مكان الدمج في دورة حياة التذكرة

1. **Ticket Created** → Classification + Priority + Assignment Suggestion.
2. **Ticket Updated** → Summary Refresh + SLA Risk Scoring.
3. **Before Agent Reply** → Draft Response Generation.
4. **Ticket Closed** → Root Cause + Final Fix Summary.

---

## 3) Architecture موصى بها

## خيار سحابي سريع
- GLPI
- n8n
- LLM API (OpenAI/Azure/OpenRouter)

## خيار داخلي عالي الخصوصية
- GLPI
- n8n
- Ollama (local model)

**التدفق القياسي:**
`GLPI Webhook -> n8n -> Prompt Builder -> LLM -> Validation Node -> GLPI Update`

---

## 4) Prompt Template مختصر (Classification)

استخدم Prompt منظم مثل:

```text
System:
أنت مساعد تصنيف تذاكر خدمة موظفين. أرجع JSON فقط.

User:
العنوان: {{title}}
الوصف: {{description}}
القسم: {{department}}

أعد JSON بالشكل:
{
  "category": "HR|IT|Payroll|Admin|Other",
  "priority": "Low|Medium|High|Critical",
  "confidence": 0.0,
  "reason": "short reason"
}
```

---

## 5) قواعد أمان وحوكمة
- Masking للبيانات الحساسة قبل الإرسال للـ LLM.
- منع أي إجراء إغلاق تلقائي بدون موافقة بشرية.
- تسجيل ناتج AI داخل تعليق داخلي (Internal Note) للمراجعة.
- مراقبة جودة المخرجات أسبوعيًا وتحسين الـ Prompts.

---

## 6) قياس النجاح
- دقة التصنيف.
- تحسن زمن أول رد.
- انخفاض متوسط زمن الحل.
- انخفاض خروقات SLA.
- معدل قبول Agents للاقتراحات.

---

## 7) خطة إطلاق تدريجية
- **الأسبوع 1:** Classification + Summary فقط.
- **الأسبوع 2:** Draft Reply.
- **الأسبوع 3:** Assignment Suggestion.
- **الأسبوع 4:** SLA Risk + تنبيهات ذكية.

ابدأ صغيرًا، قِس النتائج، ثم فعّل الأتمتة الكاملة تدريجيًا.
