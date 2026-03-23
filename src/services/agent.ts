import { callOpenRouter } from './openrouter';
import { ai } from './gemini';
import { callPollinationsText } from './pollinations';
import { ThinkingLevel } from '@google/genai';

export const runNilbornAgent = async (
  topic: string,
  minAccuracy: number,
  onLog: (msg: string, isError?: boolean) => void
) => {
  onLog('🚀 بدء نظام NILBORN Agent...');
  onLog(`🎯 الدقة المطلوبة: ${minAccuracy}%`);
  onLog('📡 جاري إرسال المهام لطاقم البحث (5 نماذج تعمل بالتوازي)...');

  const researchPrompt = `أنت باحث خبير. قم ببحث شامل ومفصل حول الموضوع التالي وقدم أهم الحقائق، الإحصائيات، ووجهات النظر المختلفة. الموضوع: ${topic}`;

  try {
    // 1. Research Phase
    const [res1, res2, res3, res4, res5, res6, res7] = await Promise.all([
      callOpenRouter('openai/gpt-oss-120b:free', researchPrompt).then(r => { onLog('✅ GPT-OSS-120b (GPT) أنهى بحثه.'); return r; }),
      ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: researchPrompt,
      }).then(r => { onLog('✅ Gemini-2.0-Flash (1) أنهى بحثه.'); return r.text; }),
      callOpenRouter('minimax/minimax-m2.5:free', researchPrompt).then(r => { onLog('✅ Minimax-M2.5 أنهى بحثه.'); return r; }),
      callOpenRouter('stepfun/step-3.5-flash:free', researchPrompt).then(r => { onLog('✅ Step-3.5-Flash أنهى بحثه.'); return r; }),
      ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: researchPrompt,
      }).then(r => { onLog('✅ Gemini-2.0-Flash (2) أنهى بحثه.'); return r.text; }),
      ai.models.generateContent({
        model: 'gemini-2.0-flash-lite',
        contents: researchPrompt,
      }).then(r => { onLog('✅ Gemini-2.0-Flash-Lite أنهى بحثه.'); return r.text; }),
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-preview',
        contents: researchPrompt,
      }).then(r => { onLog('✅ Gemini-3.1-Flash-Lite أنهى بحثه.'); return r.text; })
    ]);

    let isApproved = false;
    let iterations = 0;
    let critique = '';
    let finalReport = '';

    while (!isApproved && iterations < 3) {
      iterations++;
      onLog(`\n📝 بدء صياغة التقرير الشامل (المحاولة ${iterations})...`);

      const synthesisPrompt = `
        لديك 7 تقارير من باحثين مختلفين حول الموضوع: "${topic}".
        ${critique ? `ملاحظة هامة جداً: التقرير السابق تم رفضه من قبل المدقق للأسباب التالية: ${critique}. يرجى تصحيح هذه الأخطاء بدقة.` : ''}
        
        التقارير:
        1: ${res1}
        2: ${res2}
        3: ${res3}
        4: ${res4}
        5: ${res5}
        6: ${res6}
        7: ${res7}

        اكتب تقريراً نهائياً شاملاً ومنسقاً بشكل ممتاز (Markdown).
        يجب أن يحتوي على:
        - 📌 خلاصة تنفيذية
        - 📊 التفاصيل والحقائق الرئيسية
        - 💡 وجهات النظر المختلفة
        - 🎯 استنتاج نهائي
      `;

      const draftResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: synthesisPrompt,
      });
      finalReport = draftResponse.text || '';
      onLog('✅ تم الانتهاء من صياغة التقرير.');

      onLog('⚖️ إرسال التقرير للمدقق (Judge Model) للتقييم...');
      const judgePrompt = `
        أنت مدقق جودة صارم جداً. اقرأ التقرير التالي حول "${topic}".
        هل التقرير دقيق جداً، شامل، وموثوق بنسبة 100%؟
        أعط تقييماً من 0 إلى 100.
        إذا كان التقييم ${minAccuracy} أو أكثر، اكتب في البداية "مقبول" ثم سبب القبول.
        إذا كان أقل من ${minAccuracy}، اكتب في البداية "مرفوض" ثم اذكر الأسباب وما يجب تعديله بالتفصيل.
        
        التقرير:
        ${finalReport}
      `;

      const judgeResponse = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: judgePrompt,
        config: { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
      });
      const judgeText = judgeResponse.text || '';

      if (judgeText.includes('مقبول') || judgeText.includes('APPROVED')) {
        isApproved = true;
        onLog(`🎉 المدقق: التقرير مقبول! (التقييم > ${minAccuracy}%)\nالسبب: ${judgeText.replace('مقبول', '').substring(0, 100)}...`);
      } else {
        critique = judgeText;
        onLog(`⚠️ المدقق: التقرير مرفوض! التقييم أقل من ${minAccuracy}%.\nالأسباب: ${judgeText.replace('مرفوض', '').substring(0, 150)}...`);
        onLog('🔄 جاري إعادة التقرير لفريق الصياغة لتعديله بناءً على ملاحظات المدقق...');
      }
    }

    if (!isApproved) {
      onLog('⚠️ تم الوصول للحد الأقصى من المحاولات. سيتم عرض أفضل نسخة تم التوصل إليها.');
    }

    return finalReport;
  } catch (error: any) {
    if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
      onLog('❌ لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.', true);
    }
    throw error;
  }
};

export const runProjectAdvisorAgent = async (
  projectIdea: string,
  location: string,
  onLog: (msg: string, isError?: boolean) => void
) => {
  onLog('🚀 بدء نظام المستشار الاستراتيجي للمشاريع...');
  onLog(`📍 المنطقة المستهدفة: ${location}`);
  onLog('🧠 جاري تحليل الفكرة من زوايا متعددة (4 خبراء ذكاء اصطناعي)...');

  const marketPrompt = `أنت خبير في تحليل السوق. قم بتحليل فكرة المشروع التالية في منطقة "${location}": "${projectIdea}". ركز على المنافسة المحلية، حجم الطلب، والجمهور المستهدف.`;
  const legalPrompt = `أنت مستشار قانوني واقتصادي. قم بتحليل فكرة المشروع التالية في منطقة "${location}": "${projectIdea}". ركز على القوانين المحلية، الضرائب، والتحديات البيروقراطية.`;
  const riskPrompt = `أنت خبير في إدارة المخاطر. قم بتحليل فكرة المشروع التالية في منطقة "${location}": "${projectIdea}". ركز على أسباب الفشل المحتملة والتحديات التشغيلية.`;
  const financePrompt = `أنت مستشار مالي. قم بتحليل فكرة المشروع التالية في منطقة "${location}": "${projectIdea}". ركز على التكاليف التقديرية، العائد على الاستثمار، والجدوى المالية.`;

  try {
    const [marketRes, legalRes, riskRes, financeRes] = await Promise.all([
      callOpenRouter('openai/gpt-oss-120b:free', marketPrompt).then(r => { onLog('📊 خبير السوق أنهى تحليله.'); return r; }),
      ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: legalPrompt,
      }).then(r => { onLog('⚖️ المستشار القانوني أنهى تحليله.'); return r.text; }),
      callOpenRouter('minimax/minimax-m2.5:free', riskPrompt).then(r => { onLog('⚠️ خبير المخاطر أنهى تحليله.'); return r; }),
      ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: financePrompt,
      }).then(r => { onLog('💰 المستشار المالي أنهى تحليله.'); return r.text; })
    ]);

    onLog('\n📝 جاري دمج التقارير وصياغة القرار النهائي...');

    const synthesisPrompt = `
      بصفتك كبير المستشارين الاستراتيجيين، لديك 4 تقارير حول مشروع "${projectIdea}" في "${location}":
      
      1. تحليل السوق: ${marketRes}
      2. التحليل القانوني: ${legalRes}
      3. تحليل المخاطر: ${riskRes}
      4. التحليل المالي: ${financeRes}

      يجب أن تعطي قراراً قاطعاً (نعم أو لا) في بداية التقرير.
      نسق التقرير باستخدام Markdown ليكون احترافياً جداً:
      - 🏁 القرار النهائي (بشكل بارز وقاطع)
      - 📈 ملخص الجدوى
      - 🛡️ استراتيجية مواجهة المخاطر
      - 💡 نصائح ذهبية للبدء
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: synthesisPrompt,
      config: { thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH } }
    });

    onLog('🎉 تم الانتهاء من التقييم الشامل.');
    return response.text || '';
  } catch (error: any) {
    onLog('❌ حدث خطأ أثناء التحليل الاستراتيجي.', true);
    throw error;
  }
};
