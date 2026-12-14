package com.afaq.studio.video

import android.content.Context
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.sin

enum class MusicStyle(val label: String) {
    NONE("بدون موسيقى"),
    CALM("هادئة فخمة"),
    MODERN("عصرية حماسية"),
    CORPORATE("شركات وإعلانات"),
    FILE("من ملف على الهاتف"),
}

/** Stereo 16-bit PCM held in memory. */
class Pcm(val data: ShortArray, val rate: Int, val channels: Int)

object Audio {
    private const val RATE = 44100

    /** Original royalty-free music synthesised on the phone, so no copyright issues on social media. */
    fun synth(style: MusicStyle, seconds: Double): Pcm {
        val n = (seconds * RATE).toInt()
        val l = FloatArray(n); val r = FloatArray(n)
        val bpm = when (style) { MusicStyle.MODERN -> 112.0; MusicStyle.CORPORATE -> 100.0; else -> 72.0 }
        val beat = 60.0 / bpm
        // A minor - F - C - G, a progression that sounds "architectural" and optimistic.
        val chords = arrayOf(
            doubleArrayOf(57.0, 60.0, 64.0), doubleArrayOf(53.0, 57.0, 60.0),
            doubleArrayOf(48.0, 52.0, 55.0), doubleArrayOf(55.0, 59.0, 62.0)
        )
        fun hz(m: Double) = 440.0 * Math.pow(2.0, (m - 69) / 12)
        val barLen = beat * 4
        // Pads
        for (i in 0 until n) {
            val t = i.toDouble() / RATE
            val bar = (t / barLen).toInt()
            val ch = chords[bar % 4]
            val inBar = t - bar * barLen
            val env = min(1.0, inBar / 0.8) * min(1.0, (barLen - inBar) / 0.5 + 0.35)
            var s = 0.0
            for ((k, m) in ch.withIndex()) {
                val f = hz(m)
                s += sin(2 * PI * f * t) * 0.5 + sin(2 * PI * f * 2.003 * t) * 0.18 + sin(2 * PI * f * 0.5 * t + k) * 0.22
            }
            val pad = s * env * (if (style == MusicStyle.CALM) 0.075 else 0.05)
            val wob = sin(2 * PI * 0.15 * t) * 0.3
            l[i] += (pad * (1 + wob)).toFloat(); r[i] += (pad * (1 - wob)).toFloat()
        }
        // Plucked arpeggio (piano-like)
        val step = if (style == MusicStyle.CALM) beat else beat / 2
        val pattern = intArrayOf(0, 1, 2, 1, 2, 0, 1, 2)
        var k = 0; var t0 = 0.0
        while (t0 < seconds) {
            val bar = (t0 / barLen).toInt()
            val note = chords[bar % 4][pattern[k % pattern.size]] + 12
            val f = hz(note)
            val start = (t0 * RATE).toInt(); val len = (RATE * 1.6).toInt()
            val pan = if (k % 2 == 0) 0.7f else 1.3f
            for (j in 0 until len) {
                val idx = start + j; if (idx >= n) break
                val tt = j.toDouble() / RATE
                val e = exp(-tt * 3.2) * min(1.0, tt / 0.004)
                val v = (sin(2 * PI * f * tt) + 0.35 * sin(2 * PI * f * 2 * tt) + 0.12 * sin(2 * PI * f * 3 * tt)) * e * 0.11
                l[idx] += (v * (2 - pan)).toFloat(); r[idx] += (v * pan).toFloat()
            }
            t0 += step; k++
        }
        // Drums for modern / corporate
        if (style == MusicStyle.MODERN || style == MusicStyle.CORPORATE) {
            var bt = barLen // start after the first bar
            var b = 0
            while (bt < seconds) {
                val start = (bt * RATE).toInt()
                val kick = b % 2 == 0 || style == MusicStyle.MODERN
                if (kick) for (j in 0 until RATE / 4) {
                    val idx = start + j; if (idx >= n) break
                    val tt = j.toDouble() / RATE
                    val f = 50 + 90 * exp(-tt * 30)
                    val v = sin(2 * PI * f * tt) * exp(-tt * 9) * 0.45
                    l[idx] += v.toFloat(); r[idx] += v.toFloat()
                }
                // hi-hat on off-beats
                val hs = ((bt + beat / 2) * RATE).toInt()
                var seed = 12345 + b
                for (j in 0 until RATE / 20) {
                    val idx = hs + j; if (idx >= n) break
                    seed = seed * 1103515245 + 12345
                    val noise = ((seed shr 16) and 0x7fff) / 16384.0 - 1.0
                    val v = noise * exp(-j.toDouble() / RATE * 60) * 0.06
                    l[idx] += v.toFloat(); r[idx] += v.toFloat()
                }
                // bass
                val bar = (bt / barLen).toInt()
                val bf = hz(chords[bar % 4][0] - 24)
                for (j in 0 until (beat * RATE * 0.9).toInt()) {
                    val idx = start + j; if (idx >= n) break
                    val tt = j.toDouble() / RATE
                    val v = (sin(2 * PI * bf * tt) + 0.3 * sin(4 * PI * bf * tt)) * exp(-tt * 2.5) * 0.16
                    l[idx] += v.toFloat(); r[idx] += v.toFloat()
                }
                bt += beat; b++
            }
        }
        return toPcm(l, r, seconds)
    }

    private fun toPcm(l: FloatArray, r: FloatArray, seconds: Double): Pcm {
        val n = l.size
        var peak = 0.01f
        for (i in 0 until n) peak = maxOf(peak, kotlin.math.abs(l[i]), kotlin.math.abs(r[i]))
        val g = 0.85f / peak
        val out = ShortArray(n * 2)
        val fadeIn = RATE * 0.8; val fadeOut = RATE * 2.0
        for (i in 0 until n) {
            val f = min(1.0, i / fadeIn) * min(1.0, (n - i) / fadeOut)
            out[2 * i] = (l[i] * g * f * 32767).toInt().coerceIn(-32768, 32767).toShort()
            out[2 * i + 1] = (r[i] * g * f * 32767).toInt().coerceIn(-32768, 32767).toShort()
        }
        return Pcm(out, RATE, 2)
    }

    /** Decodes any audio file Android can play (mp3, m4a, ogg, wav...), loops/trims it to [seconds] and fades it. */
    fun decode(ctx: Context, uri: Uri, seconds: Double): Pcm {
        val ex = MediaExtractor(); ex.setDataSource(ctx, uri, null)
        val ti = (0 until ex.trackCount).first { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/") }
        ex.selectTrack(ti)
        val fmt = ex.getTrackFormat(ti)
        val dec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME)!!)
        dec.configure(fmt, null, null, 0); dec.start()
        var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var ch = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        val chunks = ArrayList<ShortArray>(); var total = 0
        val info = MediaCodec.BufferInfo(); var inDone = false
        val maxSamples = (seconds * rate * ch).toLong() + rate * ch
        loop@ while (true) {
            if (!inDone) {
                val ii = dec.dequeueInputBuffer(10_000)
                if (ii >= 0) {
                    val sz = ex.readSampleData(dec.getInputBuffer(ii)!!, 0)
                    if (sz < 0) { dec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); inDone = true }
                    else { dec.queueInputBuffer(ii, 0, sz, ex.sampleTime, 0); ex.advance() }
                }
            }
            val oi = dec.dequeueOutputBuffer(info, 10_000)
            if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                rate = dec.outputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                ch = dec.outputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            } else if (oi >= 0) {
                val b = dec.getOutputBuffer(oi)!!.order(ByteOrder.nativeOrder())
                b.position(info.offset); b.limit(info.offset + info.size)
                val s = ShortArray(info.size / 2); b.asShortBuffer().get(s)
                chunks.add(s); total += s.size
                dec.releaseOutputBuffer(oi, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0 || total > maxSamples) break@loop
            }
        }
        dec.stop(); dec.release(); ex.release()
        val src = ShortArray(total); var p = 0
        for (c in chunks) { c.copyInto(src, p); p += c.size }
        // to stereo, looped to length
        val frames = (seconds * rate).toInt()
        val l = FloatArray(frames); val r = FloatArray(frames)
        val srcFrames = maxOf(1, src.size / ch)
        for (i in 0 until frames) {
            val j = (i % srcFrames) * ch
            if (src.isEmpty()) break
            l[i] = src[j] / 32768f; r[i] = src[j + if (ch > 1) 1 else 0] / 32768f
        }
        val pcm = toPcm(l, r, seconds)
        return Pcm(pcm.data, rate, 2)
    }

    /** Encodes PCM to AAC and muxes it with the silent video into [out]. */
    fun muxWithVideo(video: File, pcm: Pcm, out: File) {
        val aacFile = File(out.parentFile, "tmp_audio.m4a")
        encodeAac(pcm, aacFile)
        val muxer = MediaMuxer(out.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        val vx = MediaExtractor().apply { setDataSource(video.absolutePath) }
        val ax = MediaExtractor().apply { setDataSource(aacFile.absolutePath) }
        vx.selectTrack(0); ax.selectTrack(0)
        val vt = muxer.addTrack(vx.getTrackFormat(0)); val at = muxer.addTrack(ax.getTrackFormat(0))
        val videoDur = vx.getTrackFormat(0).getLong(MediaFormat.KEY_DURATION)
        muxer.start()
        val buf = ByteBuffer.allocate(4 * 1024 * 1024); val info = MediaCodec.BufferInfo()
        fun copy(ex: MediaExtractor, track: Int, limitUs: Long) {
            while (true) {
                info.size = ex.readSampleData(buf, 0)
                if (info.size < 0 || ex.sampleTime > limitUs) break
                info.offset = 0; info.presentationTimeUs = ex.sampleTime
                info.flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                muxer.writeSampleData(track, buf, info); ex.advance()
            }
        }
        copy(vx, vt, Long.MAX_VALUE); copy(ax, at, videoDur)
        muxer.stop(); muxer.release(); vx.release(); ax.release(); aacFile.delete()
    }

    private fun encodeAac(pcm: Pcm, out: File) {
        val fmt = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, pcm.rate, pcm.channels).apply {
            setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
            setInteger(MediaFormat.KEY_BIT_RATE, 192_000)
            setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
        }
        val enc = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        enc.configure(fmt, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); enc.start()
        val muxer = MediaMuxer(out.absolutePath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var track = -1; var started = false
        val info = MediaCodec.BufferInfo()
        var pos = 0; var inDone = false
        val bytesPerFrame = 2 * pcm.channels
        while (true) {
            if (!inDone) {
                val ii = enc.dequeueInputBuffer(10_000)
                if (ii >= 0) {
                    val ib = enc.getInputBuffer(ii)!!; ib.clear()
                    val count = minOf(ib.capacity() / 2, 4096 * pcm.channels, pcm.data.size - pos)
                    val pts = (pos / pcm.channels).toLong() * 1_000_000L / pcm.rate
                    if (count <= 0) { enc.queueInputBuffer(ii, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM); inDone = true }
                    else {
                        ib.order(ByteOrder.nativeOrder()).asShortBuffer().put(pcm.data, pos, count)
                        enc.queueInputBuffer(ii, 0, count * 2, pts, 0); pos += count
                    }
                }
            }
            val oi = enc.dequeueOutputBuffer(info, 10_000)
            if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) { track = muxer.addTrack(enc.outputFormat); muxer.start(); started = true }
            else if (oi >= 0) {
                val ob = enc.getOutputBuffer(oi)!!
                if (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) info.size = 0
                if (info.size > 0 && started) { ob.position(info.offset); ob.limit(info.offset + info.size); muxer.writeSampleData(track, ob, info) }
                enc.releaseOutputBuffer(oi, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
            }
        }
        @Suppress("UNUSED_VARIABLE") val unused = bytesPerFrame
        enc.stop(); enc.release(); muxer.stop(); muxer.release()
    }
}
