# BooksOS Generic Virtual Target (inherits upstream AOSP Cuttlefish phone baseline)
# Does NOT define physical device trees, kernels, or proprietary vendor binaries.

$(call inherit-product, device/google/cuttlefish/vsoc_x86_64_only/phone/aosp_cf.mk)
$(call inherit-product, build/configuration/booksos_common.mk)

PRODUCT_NAME := booksos_cf_x86_64
PRODUCT_DEVICE := vsoc_x86_64_only
PRODUCT_MODEL := BooksOS Cuttlefish Reference
