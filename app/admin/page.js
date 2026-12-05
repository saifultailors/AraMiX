'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import AdminGuard from '@/components/AdminGuard';

const BUCKET = 'product-images';
const SIZE_LIST = ['S', 'M', 'L', 'XL'];

let uid = 0;

const newColor = (data = {}) => ({
  id: ++uid,
  name: data.name || '',
  file: null,
  preview: data.image || '',
  image: data.image || '',
});

async function uploadFile(file, folder) {
  const ext = (file.name.split('.').pop() || 'jpg')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'jpg';

  const path = `${folder}/${Date.now()}-${Math.random()
    .toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
  });

  if (error) throw error;

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

function AddProductAdmin() {
  const [productName, setProductName] = useState('');
  const [modelNo, setModelNo] = useState('');
  const [regularPrice, setRegularPrice] = useState('');
  const [offerPrice, setOfferPrice] = useState('');

  const [designs, setDesigns] = useState([]);
  const [colors, setColors] = useState([newColor()]);

  const [availableSizes, setAvailableSizes] = useState({
    S: true, M: true, L: true, XL: true,
  });

  const [allowCustom, setAllowCustom] = useState(true);

  const [products, setProducts] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);

  // প্রোডাক্ট লিস্ট লোড
  const fetchProducts = async () => {
    setListLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select('*');

    if (error) {
      setMessage({
        type: 'error',
        text: `প্রোডাক্টের তালিকা আনা যায়নি: ${error.message}`,
      });
    } else {
      setProducts(data || []);
    }

    setListLoading(false);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // ডিজাইনের ছবি যোগ
  const addDesigns = (fileList) => {
    const added = Array.from(fileList || []).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      url: '',
    }));

    setDesigns((prev) => [...prev, ...added]);
  };

  // ডিজাইনের ছবি বাদ
  const removeDesign = (index) => {
    setDesigns((prev) => {
      const item = prev[index];

      if (item?.file && item.preview) {
        URL.revokeObjectURL(item.preview);
      }

      return prev.filter((_, i) => i !== index);
    });
  };

  // কালার পরিবর্তন
  const updateColor = (id, patch) => {
    setColors((prev) =>
      prev.map((c) => c.id === id ? { ...c, ...patch } : c)
    );
  };

  const addColor = () => {
    setColors((prev) => [...prev, newColor()]);
  };

  const removeColor = (id) => {
    setColors((prev) => {
      const target = prev.find((c) => c.id === id);

      if (target?.file && target.preview) {
        URL.revokeObjectURL(target.preview);
      }

      return prev.filter((c) => c.id !== id);
    });
  };

  const setColorPhoto = (id, file) => {
    if (!file) return;

    setColors((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;

        if (c.file && c.preview) {
          URL.revokeObjectURL(c.preview);
        }

        return {
          ...c,
          file,
          preview: URL.createObjectURL(file),
        };
      })
    );
  };

  const handleSizeToggle = (size) => {
    setAvailableSizes((prev) => ({
      ...prev,
      [size]: !prev[size],
    }));
  };

  // ফর্ম যাচাই
  const validate = () => {
    const regular = parseFloat(regularPrice);

    if (!productName.trim()) return 'পোশাকের নাম দিন।';
    if (!modelNo.trim()) return 'মডেল নম্বর দিন।';
    if (!(regular > 0)) return 'সঠিক রেগুলার প্রাইস দিন।';

    if (offerPrice !== '') {
      const offer = parseFloat(offerPrice);

      if (!(offer > 0) || offer >= regular) {
        return 'অফার প্রাইস রেগুলার প্রাইসের চেয়ে কম হতে হবে।';
      }
    }

    if (designs.length === 0) {
      return 'কমপক্ষে একটি ডিজাইনের ছবি রাখুন।';
    }

    const names = colors.map((c) => c.name.trim().toLowerCase());

    if (names.length === 0) return 'কমপক্ষে একটি কালার যোগ করুন।';
    if (names.some((n) => !n)) return 'প্রতিটি কালারের নাম দিন।';

    if (new Set(names).size !== names.length) {
      return 'একই নামে দুটি কালার দেওয়া যাবে না।';
    }

    const noPhoto = colors.find((c) => !c.file && !c.image);

    if (noPhoto) {
      return `"${noPhoto.name}" কালারের একটি ছবি দিন।`;
    }

    if (!SIZE_LIST.some((s) => availableSizes[s])) {
      return 'কমপক্ষে একটি সাইজ টিক দিন।';
    }

    return null;
  };

  // ফর্ম পরিষ্কার
  const resetForm = () => {
    designs.forEach((d) => {
      if (d.file && d.preview) URL.revokeObjectURL(d.preview);
    });

    colors.forEach((c) => {
      if (c.file && c.preview) URL.revokeObjectURL(c.preview);
    });

    setProductName('');
    setModelNo('');
    setRegularPrice('');
    setOfferPrice('');
    setDesigns([]);
    setColors([newColor()]);

    setAvailableSizes({
      S: true, M: true, L: true, XL: true,
    });

    setAllowCustom(true);
    setEditingId(null);
  };

  // পুরোনো প্রোডাক্ট এডিট
  const startEdit = (product) => {
    resetForm();
    setMessage(null);

    setEditingId(product.id);
    setProductName(product.name || '');
    setModelNo(product.model_no || '');

    setRegularPrice(
      product.price == null ? '' : String(product.price)
    );

    setOfferPrice(
      product.offer_price == null ? '' : String(product.offer_price)
    );

    setDesigns(
      Array.isArray(product.images)
        ? product.images.map((url) => ({
            file: null,
            preview: url,
            url,
          }))
        : []
    );

    setColors(
      Array.isArray(product.colors) && product.colors.length
        ? product.colors.map((c) => newColor(c))
        : [newColor()]
    );

    const sizes = Array.isArray(product.sizes) ? product.sizes : [];

    setAvailableSizes({
      S: sizes.includes('S'),
      M: sizes.includes('M'),
      L: sizes.includes('L'),
      XL: sizes.includes('XL'),
    });

    setAllowCustom(Boolean(product.allow_custom));

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  // নতুন প্রোডাক্ট যোগ অথবা পুরোনো প্রোডাক্ট আপডেট
  const handleSubmit = async (event) => {
    event.preventDefault();

    const problem = validate();

    if (problem) {
      setMessage({ type: 'error', text: problem });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const folder = `products/${Date.now()}`;

      const designUrls = await Promise.all(
        designs.map(async (d) => {
          if (d.file) {
            return uploadFile(d.file, folder);
          }

          return d.url || d.preview;
        })
      );

      const colorsWithUrls = await Promise.all(
        colors.map(async (c) => ({
          name: c.name.trim(),
          image: c.file
            ? await uploadFile(c.file, folder)
            : c.image || c.preview,
        }))
      );

      const productData = {
        name: productName.trim(),
        model_no: modelNo.trim(),
        price: parseFloat(regularPrice),
        offer_price: offerPrice === ''
          ? null
          : parseFloat(offerPrice),
        images: designUrls,
        colors: colorsWithUrls,
        sizes: SIZE_LIST.filter((s) => availableSizes[s]),
        allow_custom: allowCustom,
      };

      if (editingId !== null) {
        // আগের প্রোডাক্ট আপডেট
        const { error } = await supabase
          .from('products')
          .update(productData)
          .eq('id', editingId);

        if (error) throw error;

        setMessage({
          type: 'ok',
          text: 'প্রোডাক্টের তথ্য সফলভাবে আপডেট হয়েছে।',
          id: editingId,
        });

      } else {
        // নতুন প্রোডাক্ট তৈরি
        const { data, error } = await supabase
          .from('products')
          .insert(productData)
          .select('id')
          .single();

        if (error) throw error;

        setMessage({
          type: 'ok',
          text: 'প্রোডাক্ট সফলভাবে পাবলিশ হয়েছে!',
          id: data.id,
        });
      }

      resetForm();
      await fetchProducts();

    } catch (error) {
      console.error('Product save error:', error);

      setMessage({
        type: 'error',
        text: `সেভ করা যায়নি। কারণ: ${
          error?.message || error?.error_description || 'অজানা সমস্যা'
        }`,
      });

    } finally {
      setLoading(false);
    }
  };

  // প্রোডাক্ট ডিলিট
  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      `“${product.name || 'এই প্রোডাক্ট'}” ডিলিট করতে চান? এই কাজটি ফিরিয়ে আনা যাবে না।`
    );

    if (!confirmed) return;

    setDeletingId(product.id);
    setMessage(null);

    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id);

      if (error) throw error;

      if (editingId === product.id) {
        resetForm();
      }

      setProducts((prev) =>
        prev.filter((item) => item.id !== product.id)
      );

      setMessage({
        type: 'ok',
        text: 'প্রোডাক্টটি ডিলিট করা হয়েছে।',
      });

    } catch (error) {
      console.error('Product delete error:', error);

      setMessage({
        type: 'error',
        text: `ডিলিট করা যায়নি। কারণ: ${
          error?.message || error?.error_description || 'অজানা সমস্যা'
        }`,
      });

    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 my-8 space-y-8">

      {/* প্রোডাক্ট যোগ ও এডিট ফর্ম */}
      <section className="bg-white rounded-2xl shadow-lg p-5 md:p-6">

        <h2 className="text-2xl font-bold text-gray-800 mb-6 border-b pb-3">
          {editingId !== null
            ? 'প্রোডাক্ট এডিট করুন'
            : 'নতুন পোশাক অ্যাড করুন (অ্যাডমিন প্যানেল)'}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">

          {/* ডিজাইনের ছবি */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              পোশাকের ডিজাইনের ছবি
            </label>

            <input
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => {
                addDesigns(e.target.files);
                e.target.value = '';
              }}
              className="w-full border p-2 rounded-lg text-sm"
            />

            {designs.length > 0 && (
              <div className="flex gap-3 mt-3 flex-wrap">
                {designs.map((d, idx) => (
                  <div
                    key={`${d.preview}-${idx}`}
                    className="relative"
                  >
                    <img
                      src={d.preview}
                      alt=""
                      className="w-20 h-20 object-cover rounded-md border"
                    />

                    <button
                      type="button"
                      onClick={() => removeDesign(idx)}
                      className="absolute -top-2 -right-2 bg-black text-white w-6 h-6 rounded-full"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-gray-500 mt-2">
              এডিটের সময় পুরোনো ছবি থাকবে। নতুন ছবি যোগ করতে পারবেন।
              × চাপলে ছবি বাদ যাবে।
            </p>
          </div>

          {/* নাম ও মডেল */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                পোশাকের নাম
              </label>

              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full border p-2.5 rounded-lg outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                মডেল নম্বর
              </label>

              <input
                type="text"
                value={modelNo}
                onChange={(e) => setModelNo(e.target.value)}
                className="w-full border p-2.5 rounded-lg outline-none"
                required
              />
            </div>

          </div>

          {/* দাম */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                রেগুলার প্রাইস (টাকা)
              </label>

              <input
                type="number"
                min="1"
                value={regularPrice}
                onChange={(e) => setRegularPrice(e.target.value)}
                className="w-full border p-2.5 rounded-lg outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                অফার প্রাইস (ঐচ্ছিক)
              </label>

              <input
                type="number"
                min="1"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="অফার না থাকলে খালি রাখুন"
                className="w-full border p-2.5 rounded-lg outline-none"
              />
            </div>

          </div>

          {/* কালার */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              কালারের নাম ও সেই কালারের একটি ছবি
            </label>

            {colors.map((color) => (
              <div
                key={color.id}
                className="border rounded-xl p-3 mb-3 bg-gray-50"
              >

                <div className="flex gap-2 items-center">

                  <input
                    type="text"
                    placeholder="কালারের নাম (যেমন: কালো)"
                    value={color.name}
                    onChange={(e) =>
                      updateColor(color.id, { name: e.target.value })
                    }
                    className="flex-1 min-w-0 border p-2 rounded-lg text-sm bg-white"
                    required
                  />

                  {colors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeColor(color.id)}
                      className="text-xs text-red-600 font-semibold px-2"
                    >
                      মুছুন
                    </button>
                  )}

                </div>

                <div className="flex items-center gap-3 mt-3">

                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      setColorPhoto(color.id, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    className="flex-1 min-w-0 border p-2 rounded-lg text-sm bg-white"
                  />

                  {color.preview && (
                    <img
                      src={color.preview}
                      alt=""
                      className="w-16 h-16 object-cover rounded-lg border"
                    />
                  )}

                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addColor}
              className="text-sm text-amber-700 font-semibold mt-1"
            >
              + আরেকটি কালার যোগ করুন
            </button>
          </div>

          {/* সাইজ */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              এভেলেবেল সাইজগুলো টিক দিন
            </label>

            <div className="flex gap-4 flex-wrap">
              {SIZE_LIST.map((size) => (
                <label
                  key={size}
                  className="flex items-center gap-2 cursor-pointer bg-gray-50 px-4 py-2 rounded-lg border"
                >
                  <input
                    type="checkbox"
                    checked={availableSizes[size]}
                    onChange={() => handleSizeToggle(size)}
                    className="w-4 h-4"
                  />

                  <span className="font-bold text-gray-800">
                    {size}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* কাস্টম সাইজ */}
          <div className="flex items-center justify-between gap-4 bg-amber-50 p-4 rounded-xl border border-amber-200">

            <div>
              <h4 className="font-semibold text-gray-800 text-sm">
                কাস্টম সাইজ অপশন এলাউ করবেন?
              </h4>

              <p className="text-xs text-gray-500">
                গ্রাহক নির্বাচিত সাইজ থেকে সর্বোচ্চ ১ ইঞ্চি কম/বেশি
                মাপ বদলাতে পারবে কি না।
              </p>
            </div>

            <input
              type="checkbox"
              checked={allowCustom}
              onChange={(e) => setAllowCustom(e.target.checked)}
              className="w-6 h-6"
            />

          </div>

          {/* মেসেজ */}
          {message && (
            <div
              role="status"
              className={`p-3 rounded-lg text-sm font-medium ${
                message.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {message.text}

              {message.id && (
                <a
                  href={`/product/${message.id}`}
                  className="ml-2 underline font-semibold"
                >
                  পণ্যটি দেখুন
                </a>
              )}
            </div>
          )}

          {/* সেভ বাটন */}
          <div className="flex flex-col sm:flex-row gap-3">

            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-emerald-600 text-white py-3 rounded-xl font-semibold shadow hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading
                ? 'সেভ হচ্ছে...'
                : editingId !== null
                  ? 'পরিবর্তন সেভ করুন'
                  : 'প্রোডাক্ট পাবলিশ করুন'}
            </button>

            {editingId !== null && (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setMessage(null);
                }}
                disabled={loading}
                className="px-6 py-3 rounded-xl border font-semibold text-gray-700"
              >
                এডিট বাতিল
              </button>
            )}

          </div>

        </form>
      </section>

      {/* প্রোডাক্ট ম্যানেজমেন্ট */}
      <section className="bg-white rounded-2xl shadow-lg p-5 md:p-6">

        <div className="flex items-center justify-between gap-3 mb-5 border-b pb-3">

          <h2 className="text-xl md:text-2xl font-bold text-gray-800">
            প্রোডাক্ট ম্যানেজমেন্ট
          </h2>

          <button
            type="button"
            onClick={fetchProducts}
            disabled={listLoading}
            className="text-sm px-3 py-2 rounded-lg border text-gray-700"
          >
            {listLoading ? 'লোড হচ্ছে...' : 'রিফ্রেশ'}
          </button>

        </div>

        {listLoading ? (
          <p className="text-gray-500 text-sm">
            প্রোডাক্ট লোড হচ্ছে...
          </p>
        ) : products.length === 0 ? (
          <p className="text-gray-500 text-sm">
            এখনো কোনো প্রোডাক্ট পাওয়া যায়নি।
          </p>
        ) : (

          <div className="space-y-3">

            {products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col sm:flex-row sm:items-center gap-3 border rounded-xl p-3"
              >

                <img
                  src={
                    Array.isArray(product.images) && product.images[0]
                      ? product.images[0]
                      : '/placeholder.png'
                  }
                  alt={product.name || 'প্রোডাক্ট'}
                  className="w-20 h-20 object-cover rounded-lg border bg-gray-50"
                />

                <div className="flex-1 min-w-0">

                  <h3 className="font-semibold text-gray-800 break-words">
                    {product.name || 'নাম নেই'}
                  </h3>

                  <p className="text-sm text-gray-500">
                    মডেল: {product.model_no || '—'}
                  </p>

                  <p className="text-sm text-gray-700">
                    দাম: ৳{product.price ?? '—'}

                    {product.offer_price != null && (
                      <span className="ml-2 text-emerald-700">
                        অফার: ৳{product.offer_price}
                      </span>
                    )}
                  </p>

                </div>

                <div className="flex gap-2">

                  <button
                    type="button"
                    onClick={() => startEdit(product)}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold"
                  >
                    এডিট
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(product)}
                    disabled={deletingId === product.id}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {deletingId === product.id
                      ? 'ডিলিট হচ্ছে...'
                      : 'ডিলিট'}
                  </button>

                </div>

              </div>
            ))}

          </div>
        )}

      </section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AdminGuard>
      <AddProductAdmin />
    </AdminGuard>
  );
}
